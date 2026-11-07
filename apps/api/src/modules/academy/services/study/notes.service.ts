import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';

const MAX_NOTES_PER_LESSON = 50;

/**
 * Margin notes (Session board). Private to the learner (ADR-0017): every query filters on userId, and a note that
 * belongs to someone else is indistinguishable from one that does not exist (404). The lesson must be in a course
 * the learner is enrolled in.
 */
@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, lessonId: string) {
    await this.requireLesson(userId, lessonId);
    const rows = await this.prisma.lessonNote.findMany({ where: { userId, lessonId }, orderBy: { createdAt: 'asc' } });
    return { items: rows.map(view) };
  }

  async add(userId: string, lessonId: string, text: string) {
    const clean = this.clean(text);
    await this.requireLesson(userId, lessonId);
    if ((await this.prisma.lessonNote.count({ where: { userId, lessonId } })) >= MAX_NOTES_PER_LESSON) throw AppError.conflict('That lesson has enough notes for now');
    return view(await this.prisma.lessonNote.create({ data: { userId, lessonId, text: clean } }));
  }

  async update(userId: string, lessonId: string, id: string, text: string) {
    const clean = this.clean(text);
    const owned = await this.prisma.lessonNote.findFirst({ where: { id, userId, lessonId }, select: { id: true } });
    if (!owned) throw AppError.notFound('Note not found');
    return view(await this.prisma.lessonNote.update({ where: { id }, data: { text: clean } }));
  }

  /** Not idempotent-silent: deleting a note that is not yours (or already gone) is a 404, never a hint that it exists. */
  async remove(userId: string, lessonId: string, id: string) {
    const { count } = await this.prisma.lessonNote.deleteMany({ where: { id, userId, lessonId } });
    if (count === 0) throw AppError.notFound('Note not found');
    return { deleted: true };
  }

  private clean(text: string) {
    const t = text.trim();
    if (!t) throw AppError.validation('Write something first', { text: ['required'] });
    return t;
  }

  private async requireLesson(userId: string, lessonId: string) {
    const lesson = await this.prisma.lesson.findFirst({ where: { id: lessonId, course: { enrolments: { some: { userId, revokedAt: null } } } }, select: { id: true } });
    if (!lesson) throw AppError.notFound('Lesson not found');
  }
}

const view = (n: { id: string; lessonId: string; text: string; createdAt: Date }) => ({ id: n.id, lessonId: n.lessonId, text: n.text, createdAt: n.createdAt.toISOString() });
