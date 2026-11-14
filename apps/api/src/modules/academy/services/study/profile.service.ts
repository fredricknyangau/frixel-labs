import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
import { IdentityService } from '../../../identity/index.js';
import { DEFAULT_TIME_ZONE, formatClock, isValidTimeZone, minutesByLocalWeekday, safeTimeZone, validateWindows, weekStartInZone, type WindowInput } from '../../domain/study.js';
import type { UpdateProfileDto } from '../../dto/study.dto.js';
import { PreferencesService } from './preferences.service.js';

const DEFAULTS = { bio: '', learningGoal: '', situation: null, location: '', githubUrl: null, linkedinUrl: null, websiteUrl: null, timeZone: DEFAULT_TIME_ZONE } as const;

/**
 * The learner's profile and study windows (ADR-0024). Private to the learner (ADR-0017): every query is scoped to the
 * session's user id, and no staff route reads these tables.
 */
@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService, private readonly identity: IdentityService, private readonly prefs: PreferencesService) {}

  /** The zone every "this week" figure uses for this learner. Falls back to Nairobi for no row or an invalid stored value. */
  async zoneFor(userId: string): Promise<string> {
    const row = await this.prisma.learnerProfile.findUnique({ where: { userId }, select: { timeZone: true } });
    return safeTimeZone(row?.timeZone);
  }

  /** GET never writes: a learner with no row sees the defaults. */
  async get(userId: string, now = new Date()) {
    const account = await this.identity.getUserSummary(userId);
    if (!account) throw AppError.notFound('Account not found');
    const [row, windows, prefs] = await Promise.all([
      this.prisma.learnerProfile.findUnique({ where: { userId } }),
      this.prisma.studyWindow.findMany({ where: { userId }, orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }] }),
      this.prefs.get(userId),
    ]);
    const p = row ?? DEFAULTS;
    const zone = safeTimeZone(p.timeZone);
    const weekStart = weekStartInZone(now, zone);
    const [courses, lessonsCompleted, blocks, sessionsThisWeek] = await Promise.all([
      this.prisma.enrolment.count({ where: { userId, revokedAt: null } }),
      this.prisma.lessonProgress.count({ where: { userId, status: 'completed' } }),
      this.prisma.focusBlock.findMany({ where: { userId, kind: 'focus', completedAt: { gte: weekStart } }, select: { startedAt: true, completedAt: true, pausedTotalMs: true } }),
      this.prisma.studySession.count({ where: { userId, status: 'completed', endedAt: { gte: weekStart } } }),
    ]);
    const minutes = minutesByLocalWeekday(blocks.map((b) => ({ startedAt: b.startedAt, completedAt: b.completedAt!, pausedTotalMs: Number(b.pausedTotalMs) })), now, zone);
    return {
      displayName: account.displayName,
      email: account.email,
      bio: p.bio, learningGoal: p.learningGoal, situation: p.situation, location: p.location,
      links: { github: p.githubUrl, linkedin: p.linkedinUrl, website: p.websiteUrl },
      timeZone: p.timeZone,
      windows: windows.map((w) => ({ id: w.id, weekday: w.weekday, start: formatClock(w.startMinute), end: formatClock(w.endMinute) })),
      summary: { courses, lessonsCompleted, focusMinutesThisWeek: minutes.reduce((a, b) => a + b, 0), sessionsThisWeek, weeklyTarget: prefs.weeklySessionTarget },
    };
  }

  /** Upsert. A text field set to '' is cleared; `null` on situation or a link clears it. Fields left out are untouched. */
  async patch(userId: string, input: UpdateProfileDto) {
    if (input.timeZone !== undefined && !isValidTimeZone(input.timeZone)) throw AppError.validationFields('Unknown time zone', { timeZone: ['unknown time zone'] });
    const data: Record<string, unknown> = {};
    if (input.bio !== undefined) data.bio = input.bio;
    if (input.learningGoal !== undefined) data.learningGoal = input.learningGoal;
    if (input.location !== undefined) data.location = input.location;
    if (input.situation !== undefined) data.situation = input.situation;
    if (input.timeZone !== undefined) data.timeZone = input.timeZone;
    const link = (v: string | null | undefined) => (v === '' ? null : v);
    if (input.links?.github !== undefined) data.githubUrl = link(input.links.github);
    if (input.links?.linkedin !== undefined) data.linkedinUrl = link(input.links.linkedin);
    if (input.links?.website !== undefined) data.websiteUrl = link(input.links.website);
    await this.prisma.learnerProfile.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    return this.get(userId);
  }

  /** Replace-all in one transaction. Returns the saved list sorted by weekday, then start. */
  async putWindows(userId: string, windows: WindowInput[]) {
    const check = validateWindows(windows);
    if (!check.ok) throw AppError.validationFields('Check the study times', check.errors);
    await this.prisma.$transaction(async (tx) => {
      // Serialise two saves from two devices for the same learner, so one cannot interleave its delete with the other's insert.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`study_windows:${userId}`}, 0))`;
      await tx.studyWindow.deleteMany({ where: { userId } });
      if (check.windows.length > 0) await tx.studyWindow.createMany({ data: check.windows.map((w) => ({ userId, weekday: w.weekday, startMinute: w.startMinute, endMinute: w.endMinute })) });
    });
    const rows = await this.prisma.studyWindow.findMany({ where: { userId }, orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }] });
    return { windows: rows.map((w) => ({ id: w.id, weekday: w.weekday, start: formatClock(w.startMinute), end: formatClock(w.endMinute) })) };
  }

  /** Raw rows for the dashboard line. */
  windowRows(userId: string) {
    return this.prisma.studyWindow.findMany({ where: { userId }, orderBy: [{ weekday: 'asc' }, { startMinute: 'asc' }], select: { weekday: true, startMinute: true, endMinute: true } });
  }
}
