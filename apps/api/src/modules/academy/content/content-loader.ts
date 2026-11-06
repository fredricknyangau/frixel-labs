import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import type { ZodType } from 'zod';
import {
  capstoneFileSchema,
  competenciesFileSchema,
  type CapstoneFile,
  type CompetencyDefinition,
  courseSchema,
  guideSchema,
  type GuideFrontMatter,
  lessonFrontMatterSchema,
  pathSchema,
  STAGE_KEYS,
  type CourseDefinition,
  type LessonFrontMatter,
  type PathDefinition,
} from './schemas.js';
import { slugifyHeading } from './markdown-renderer.js';

/**
 * Reads content/academy/ from disk and validates it (ADR-0013).
 *
 * Layout:
 *   paths/<slug>/path.yaml
 *   courses/<slug>/course.yaml
 *   courses/<slug>/lessons/<lesson-slug>.md   (YAML front matter + Markdown body)
 *
 * Collects EVERY problem and throws once with the full list, so an author
 * fixes everything in one pass instead of one error per run.
 */
export interface LoadedLesson {
  frontMatter: LessonFrontMatter;
  body: string;
  file: string;
}
export interface LoadedCourse {
  definition: CourseDefinition;
  lessons: Map<string, LoadedLesson>;
}
export interface LoadedGuide {
  frontMatter: GuideFrontMatter;
  body: string;
  file: string;
}
export interface LoadedContent {
  competencies: Map<string, CompetencyDefinition>;
  /** path slug -> capstone definition */
  capstones: Map<string, CapstoneFile>;
  paths: PathDefinition[];
  guides: Map<string, LoadedGuide>;
  courses: Map<string, LoadedCourse>;
}

export class ContentValidationError extends Error {
  constructor(readonly problems: string[]) {
    super(`Content is invalid (${problems.length} problem${problems.length === 1 ? '' : 's'}):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
    this.name = 'ContentValidationError';
  }
}

function parseWith<T>(schema: ZodType<T>, raw: unknown, file: string, problems: string[]): T | undefined {
  const result = schema.safeParse(raw);
  if (result.success) return result.data;
  for (const issue of result.error.issues) problems.push(`${file}: ${issue.path.join('.') || '(root)'}: ${issue.message}`);
  return undefined;
}

/** Splits `---\nyaml\n---\nmarkdown`. */
export function splitFrontMatter(source: string, file: string): { yaml: unknown; body: string } {
  const match = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/.exec(source);
  if (!match) throw new ContentValidationError([`${file}: missing YAML front matter (--- ... ---)`]);
  try {
    return { yaml: parseYaml(match[1]!), body: match[2]! };
  } catch (error) {
    throw new ContentValidationError([`${file}: invalid YAML: ${(error as Error).message}`]);
  }
}

async function readDirs(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name).sort();
  } catch {
    return [];
  }
}

export async function loadContent(root: string): Promise<LoadedContent> {
  const problems: string[] = [];
  const rel = (file: string) => path.relative(root, file);

  const paths: PathDefinition[] = [];
  for (const dir of await readDirs(path.join(root, 'paths'))) {
    const file = path.join(root, 'paths', dir, 'path.yaml');
    try {
      const definition = parseWith(pathSchema, parseYaml(await readFile(file, 'utf8')), rel(file), problems);
      if (definition) {
        if (definition.slug !== dir) problems.push(`${rel(file)}: slug "${definition.slug}" must match its folder "${dir}"`);
        paths.push(definition);
      }
    } catch (error) {
      problems.push(`${rel(file)}: ${(error as Error).message}`);
    }
  }

  const capstones = new Map<string, CapstoneFile>();
  for (const p of paths) {
    const file = path.join(root, 'paths', p.slug, 'capstone.yaml');
    let raw: string;
    try { raw = await readFile(file, 'utf8'); } catch { continue; } // optional
    try {
      const def = parseWith(capstoneFileSchema, parseYaml(raw), rel(file), problems);
      if (def) capstones.set(p.slug, def);
    } catch (error) { problems.push(`${rel(file)}: ${(error as Error).message}`); }
  }

  const competencies = new Map<string, CompetencyDefinition>();
  const compFile = path.join(root, 'competencies.yaml');
  let compRaw: string | undefined;
  try { compRaw = await readFile(compFile, 'utf8'); } catch { /* optional: without it lessons need no competencies */ }
  if (compRaw !== undefined) {
    try {
      const parsed = parseWith(competenciesFileSchema, parseYaml(compRaw), rel(compFile), problems);
      for (const c of parsed?.competencies ?? []) {
        if (competencies.has(c.slug)) problems.push(`${rel(compFile)}: duplicate competency "${c.slug}"`);
        competencies.set(c.slug, c);
      }
    } catch (error) { problems.push(`${rel(compFile)}: ${(error as Error).message}`); }
  }

  const courses = new Map<string, LoadedCourse>();
  for (const dir of await readDirs(path.join(root, 'courses'))) {
    const courseFile = path.join(root, 'courses', dir, 'course.yaml');
    let definition: CourseDefinition | undefined;
    try {
      definition = parseWith(courseSchema, parseYaml(await readFile(courseFile, 'utf8')), rel(courseFile), problems);
    } catch (error) {
      problems.push(`${rel(courseFile)}: ${(error as Error).message}`);
    }
    if (!definition) continue;
    if (definition.slug !== dir) problems.push(`${rel(courseFile)}: slug "${definition.slug}" must match its folder "${dir}"`);

    const lessons = new Map<string, LoadedLesson>();
    const lessonDir = path.join(root, 'courses', dir, 'lessons');
    const files = (await readdir(lessonDir).catch(() => [] as string[])).filter((f) => f.endsWith('.md')).sort();
    for (const name of files) {
      const file = path.join(lessonDir, name);
      try {
        const { yaml, body } = splitFrontMatter(await readFile(file, 'utf8'), rel(file));
        const frontMatter = parseWith(lessonFrontMatterSchema, yaml, rel(file), problems);
        if (!frontMatter) continue;
        if (`${frontMatter.slug}.md` !== name) problems.push(`${rel(file)}: slug "${frontMatter.slug}" must match the file name`);
        lessons.set(frontMatter.slug, { frontMatter, body, file: rel(file) });
      } catch (error) {
        if (error instanceof ContentValidationError) problems.push(...error.problems);
        else problems.push(`${rel(file)}: ${(error as Error).message}`);
      }
    }
    courses.set(definition.slug, { definition, lessons });
  }

  const guides = new Map<string, LoadedGuide>();
  const guideDir = path.join(root, 'guides');
  for (const name of (await readdir(guideDir).catch(() => [] as string[])).filter((f) => f.endsWith('.md')).sort()) {
    const file = path.join(guideDir, name);
    try {
      const { yaml, body } = splitFrontMatter(await readFile(file, 'utf8'), rel(file));
      const frontMatter = parseWith(guideSchema, yaml, rel(file), problems);
      if (!frontMatter) continue;
      if (`${frontMatter.slug}.md` !== name) problems.push(`${rel(file)}: slug "${frontMatter.slug}" must match the file name`);
      guides.set(frontMatter.slug, { frontMatter, body, file: rel(file) });
    } catch (error) {
      if (error instanceof ContentValidationError) problems.push(...error.problems);
      else problems.push(`${rel(file)}: ${(error as Error).message}`);
    }
  }

  validateCrossReferences({ paths, courses, guides, competencies, capstones }, problems);
  if (problems.length > 0) throw new ContentValidationError(problems);
  return { paths, courses, guides, competencies, capstones };
}

/** Rules that span files. Quiz `section` ids are checked after rendering (see publisher). */
function validateCrossReferences(content: LoadedContent, problems: string[]): void {
  for (const p of content.paths) {
    for (const c of p.courses) {
      if (!content.courses.has(c.slug)) problems.push(`path ${p.slug}: unknown course "${c.slug}"`);
    }
  }

  for (const [pathSlug, cap] of content.capstones) {
    const stages = cap.brief.milestones.map((m) => m.stage);
    if (new Set(stages).size !== stages.length) problems.push(`path ${pathSlug} capstone: a stage has two milestones`);
    if (stages.length !== STAGE_KEYS.length) problems.push(`path ${pathSlug} capstone: milestones must cover all ${STAGE_KEYS.length} SDLC stages (${STAGE_KEYS.join(', ')})`);
  }

  for (const [courseSlug, course] of content.courses) {
    const where = `course ${courseSlug}`;
    const listed = course.definition.modules.flatMap((m) => m.lessons);
    const seen = new Set<string>();
    for (const slug of listed) {
      if (seen.has(slug)) problems.push(`${where}: lesson "${slug}" is listed twice`);
      seen.add(slug);
      if (!course.lessons.has(slug)) problems.push(`${where}: lesson "${slug}" is listed but has no file in lessons/`);
    }
    for (const slug of course.lessons.keys()) {
      if (!seen.has(slug)) problems.push(`${where}: lesson file "${slug}" is not listed in any module`);
    }
    for (const required of course.definition.requires_courses) {
      if (!content.courses.has(required)) problems.push(`${where}: requires unknown course "${required}"`);
      if (required === courseSlug) problems.push(`${where}: cannot require itself`);
    }

    for (const [slug, lesson] of course.lessons) {
      for (const required of lesson.frontMatter.requires) {
        if (!course.lessons.has(required)) problems.push(`${lesson.file}: requires unknown lesson "${required}"`);
        if (required === slug) problems.push(`${lesson.file}: cannot require itself`);
      }
      const outcomeCount = lesson.frontMatter.outcomes.length;
      for (const [i, q] of (lesson.frontMatter.quiz?.questions ?? []).entries()) {
        for (const o of q.outcomes) {
          if (o >= outcomeCount) problems.push(`${lesson.file}: question ${i + 1} maps to outcome ${o}, but the lesson has ${outcomeCount} outcomes`);
        }
      }
      // Competencies (G3): when a competency file exists, every lesson outcome maps to at least one known competency.
      if (content.competencies.size > 0) {
        const mapped = new Set<number>();
        for (const c of lesson.frontMatter.competencies) {
          if (!content.competencies.has(c.slug)) problems.push(`${lesson.file}: unknown competency "${c.slug}"`);
          for (const o of c.outcomes) {
            if (o >= outcomeCount) problems.push(`${lesson.file}: competency "${c.slug}" maps to outcome ${o}, but the lesson has ${outcomeCount} outcomes`);
            mapped.add(o);
          }
        }
        for (let i = 0; i < outcomeCount; i++) if (!mapped.has(i)) problems.push(`${lesson.file}: outcome ${i} ("${lesson.frontMatter.outcomes[i]}") maps to no competency`);
      } else if (lesson.frontMatter.competencies.length > 0) {
        problems.push(`${lesson.file}: lists competencies but content/academy/competencies.yaml does not exist`);
      }
      // every outcome should be checked by at least one question (docs 03 §8)
      if (lesson.frontMatter.quiz) {
        const covered = new Set(lesson.frontMatter.quiz.questions.flatMap((q) => q.outcomes));
        for (let i = 0; i < outcomeCount; i++) {
          if (!covered.has(i)) problems.push(`${lesson.file}: outcome ${i} is not checked by any quiz question`);
        }
      }
    }

    // Prerequisite cycles (depth-first search).
    const state = new Map<string, 'visiting' | 'done'>();
    const visit = (slug: string, trail: string[]): void => {
      if (state.get(slug) === 'done') return;
      if (state.get(slug) === 'visiting') {
        problems.push(`${where}: prerequisite cycle ${[...trail, slug].join(' -> ')}`);
        return;
      }
      state.set(slug, 'visiting');
      for (const r of course.lessons.get(slug)?.frontMatter.requires ?? []) if (course.lessons.has(r)) visit(r, [...trail, slug]);
      state.set(slug, 'done');
    };
    for (const slug of course.lessons.keys()) visit(slug, []);
  }

  // course-level prerequisite cycles
  for (const start of content.courses.keys()) {
    const stack = [...(content.courses.get(start)?.definition.requires_courses ?? [])];
    const seen = new Set<string>();
    while (stack.length) {
      const next = stack.pop()!;
      if (next === start) {
        problems.push(`course ${start}: course prerequisite cycle`);
        break;
      }
      if (seen.has(next)) continue;
      seen.add(next);
      stack.push(...(content.courses.get(next)?.definition.requires_courses ?? []));
    }
  }
}

export { slugifyHeading };
