import { accessSync, constants, existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { AuditService, type AuditContext } from '../../platform/index.js';
import { ContentValidationError } from '../content/content-loader.js';
import { summarise } from '../domain/publish-run.js';
import { PublishService } from './publish.service.js';

export type ContentFileCategory = 'course' | 'lesson' | 'guide' | 'path' | 'root';

export interface ContentFileEntry {
  path: string;
  category: ContentFileCategory;
  course_slug: string | null;
  size_bytes: number;
  updated_at: string;
}

const ALLOWED_EXT = new Set(['.md', '.yaml']);
const MAX_CONTENT_BYTES = 512 * 1024; // 512 KB cap per file

/** Resolve a safe relative path inside `root`. Rejects traversal, absolute paths, hidden segments, symlinks outside root, and disallowed extensions. */
export function resolveSafeContentPath(root: string, relPath: string): { abs: string; rel: string } {
  if (!relPath || relPath.includes('\0')) throw AppError.validation('Invalid file path', { path: ['invalid path'] });
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.startsWith('..') || normalized.split('/').some((seg) => !seg || seg === '.' || seg === '..' || seg.startsWith('.'))) {
    throw AppError.validation('Invalid file path', { path: ['path must stay inside content/academy'] });
  }
  const ext = path.extname(normalized).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) {
    throw AppError.validation('Only .md and .yaml files are editable', { path: ['only .md and .yaml files are allowed'] });
  }
  const absRoot = path.resolve(root);
  const abs = path.resolve(absRoot, normalized);
  if (abs !== absRoot && !abs.startsWith(`${absRoot}${path.sep}`)) {
    throw AppError.validation('Path escapes content root', { path: ['path escapes content root'] });
  }
  return { abs, rel: normalized };
}

export function classifyContentPath(rel: string): { category: ContentFileCategory; course_slug: string | null } {
  const parts = rel.split('/');
  if (parts[0] === 'courses' && parts.length >= 3) {
    const courseSlug = parts[1] ?? null;
    if (parts[2] === 'lessons' && rel.endsWith('.md')) return { category: 'lesson', course_slug: courseSlug };
    return { category: 'course', course_slug: courseSlug };
  }
  if (parts[0] === 'guides') return { category: 'guide', course_slug: null };
  if (parts[0] === 'paths') return { category: 'path', course_slug: null };
  return { category: 'root', course_slug: null };
}

function currentGitSha(): string | undefined {
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return undefined;
  }
}

/**
 * Git-backed Academy content workspace (Option A). Reads/writes files under `content/academy/`,
 * validates every edit with PublishService.validate() (rolling back on Zod failure), and audits all mutations.
 */
@Injectable()
export class ContentWorkspaceService {
  constructor(
    private readonly publish: PublishService,
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  contentRoot(): string {
    const configured = process.env.ACADEMY_CONTENT_DIR;
    return configured ? path.resolve(configured) : path.resolve(process.cwd(), '../../content/academy');
  }

  private isWritable(root: string): boolean {
    try {
      accessSync(root, constants.R_OK | constants.W_OK);
      return true;
    } catch {
      return false;
    }
  }

  private assertWritable(root: string): void {
    if (!existsSync(root) || !this.isWritable(root)) {
      throw AppError.conflict('The content/academy directory is not writable in this environment. Edit content in Git and merge to main to publish.');
    }
  }

  listFiles(): { writable: boolean; root_hint: string; files: ContentFileEntry[] } {
    const root = this.contentRoot();
    if (!existsSync(root)) return { writable: false, root_hint: 'content/academy', files: [] };
    const files: ContentFileEntry[] = [];
    const walk = (dir: string, prefix: string) => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        const abs = path.join(dir, entry.name);
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        if (entry.isDirectory()) {
          walk(abs, rel);
        } else if (entry.isFile() && ALLOWED_EXT.has(path.extname(entry.name).toLowerCase())) {
          const st = statSync(abs);
          const { category, course_slug } = classifyContentPath(rel);
          files.push({ path: rel, category, course_slug, size_bytes: st.size, updated_at: st.mtime.toISOString() });
        }
      }
    };
    walk(root, '');
    files.sort((a, b) => a.path.localeCompare(b.path));
    return { writable: this.isWritable(root), root_hint: 'content/academy', files };
  }

  readFile(relPath: string): { path: string; content: string; updated_at: string } {
    const root = this.contentRoot();
    const { abs, rel } = resolveSafeContentPath(root, relPath);
    if (!existsSync(abs)) throw AppError.notFound(`Content file "${rel}" not found`);
    const realRoot = realpathSync(root);
    const realAbs = realpathSync(abs);
    if (!realAbs.startsWith(`${realRoot}${path.sep}`)) {
      throw AppError.validation('Symlink escapes content root', { path: ['invalid symlink'] });
    }
    const st = statSync(realAbs);
    return { path: rel, content: readFileSync(realAbs, 'utf8'), updated_at: st.mtime.toISOString() };
  }

  async saveFile(ctx: AuditContext, relPath: string, content: string, reason: string): Promise<{ path: string; updated_at: string }> {
    const root = this.contentRoot();
    this.assertWritable(root);
    if (Buffer.byteLength(content, 'utf8') > MAX_CONTENT_BYTES) {
      throw AppError.validation('File exceeds 512 KB limit', { content: ['file too large'] });
    }
    const { abs, rel } = resolveSafeContentPath(root, relPath);
    if (!existsSync(abs)) throw AppError.notFound(`Content file "${rel}" not found`);
    const previous = readFileSync(abs, 'utf8');
    writeFileSync(abs, content, 'utf8');
    try {
      await this.publish.validate(root);
    } catch (error) {
      writeFileSync(abs, previous, 'utf8');
      if (error instanceof ContentValidationError) {
        throw AppError.validation(error.message, { content: [error.message] });
      }
      throw error;
    }
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        ...ctx,
        action: 'academy.content.saved',
        targetType: 'content_file',
        targetId: rel,
        after: { path: rel, bytes: Buffer.byteLength(content, 'utf8') },
        reason,
        reasonRequired: true,
      }),
    );
    return { path: rel, updated_at: statSync(abs).mtime.toISOString() };
  }

  async createFile(ctx: AuditContext, relPath: string, content: string, reason: string): Promise<{ path: string; updated_at: string }> {
    const root = this.contentRoot();
    this.assertWritable(root);
    if (Buffer.byteLength(content, 'utf8') > MAX_CONTENT_BYTES) {
      throw AppError.validation('File exceeds 512 KB limit', { content: ['file too large'] });
    }
    const { abs, rel } = resolveSafeContentPath(root, relPath);
    if (existsSync(abs)) throw AppError.conflict(`File "${rel}" already exists.`);
    mkdirSync(path.dirname(abs), { recursive: true });
    writeFileSync(abs, content, 'utf8');
    try {
      await this.publish.validate(root);
    } catch (error) {
      try { unlinkSync(abs); } catch { /* ignore cleanup error */ }
      if (error instanceof ContentValidationError) {
        throw AppError.validation(error.message, { content: [error.message] });
      }
      throw error;
    }
    await this.prisma.$transaction((tx) =>
      this.audit.record(tx, {
        ...ctx,
        action: 'academy.content.created',
        targetType: 'content_file',
        targetId: rel,
        after: { path: rel, bytes: Buffer.byteLength(content, 'utf8') },
        reason,
        reasonRequired: true,
      }),
    );
    return { path: rel, updated_at: statSync(abs).mtime.toISOString() };
  }

  async publishNow(ctx: AuditContext) {
    const root = this.contentRoot();
    if (!existsSync(root)) throw AppError.conflict('content/academy directory not found.');
    try {
      const report = await this.publish.publishRecorded(root, {
        gitSha: currentGitSha(),
        trigger: 'cli',
        actor: `admin:${ctx.actor.userId}`,
        retireMissing: true,
      });
      const summary = summarise(report);
      await this.prisma.$transaction((tx) =>
        this.audit.record(tx, {
          ...ctx,
          action: 'academy.content.published',
          targetType: 'content',
          after: summary,
          reason: 'Published from Admin Markdown editor',
          reasonRequired: true,
        }),
      );
      return { summary, courses: report.courses, paths: report.paths, guides: report.guides, retired: report.retired };
    } catch (error) {
      if (error instanceof ContentValidationError) {
        throw AppError.validation(error.message, { content: [error.message] });
      }
      throw error;
    }
  }
}
