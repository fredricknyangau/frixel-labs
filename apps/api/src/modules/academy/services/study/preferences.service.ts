import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';

export interface PreferencePatch {
  plainReading?: boolean; paperTheme?: 'cream' | 'graph'; defaultMethodSlug?: string | null;
  focusMinutes?: number; breakMinutes?: number; /** null = no target */ weeklySessionTarget?: number | null;
  experienceLevel?: 'new_to_tech' | 'some_experience' | 'working_developer'; readAloudCode?: boolean;
}

const DEFAULTS = { plainReading: false, paperTheme: 'cream', defaultMethodId: null, focusMinutes: 25, breakMinutes: 5, weeklySessionTarget: 3, experienceLevel: null, onboardingCompletedAt: null, readAloudCode: false } as const;

@Injectable()
export class PreferencesService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET never writes: a learner with no row sees the defaults. */
  async get(userId: string) {
    const row = await this.prisma.learnerPreference.findUnique({ where: { userId }, include: { defaultMethod: { select: { slug: true } } } });
    return this.view(row ?? { ...DEFAULTS, defaultMethod: null });
  }

  /** Raw numbers for other services (timer lengths). */
  async timers(userId: string) {
    const row = await this.prisma.learnerPreference.findUnique({ where: { userId } });
    return { focusMinutes: row?.focusMinutes ?? 25, breakMinutes: row?.breakMinutes ?? 5 };
  }

  async update(userId: string, patch: PreferencePatch) {
    const { defaultMethodSlug, ...rest } = patch;
    const data: Record<string, unknown> = { ...rest };
    if (defaultMethodSlug !== undefined) {
      if (defaultMethodSlug === null) data.defaultMethodId = null;
      else {
        const m = await this.prisma.studyMethod.findUnique({ where: { slug: defaultMethodSlug } });
        if (!m) throw AppError.validation('Unknown study method', { defaultMethodSlug: ['unknown method'] });
        data.defaultMethodId = m.id;
      }
    }
    await this.prisma.learnerPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data });
    return this.get(userId);
  }

  /**
   * Idempotent: repeating it overwrites the same choices and keeps the FIRST completion time. Only the fields that were sent are
   * written, so a learner who onboarded under the old four questions keeps their saved reading style, length and target. The
   * learning goal lands on the learner profile (private, ADR-0024).
   */
  async onboard(userId: string, input: { experienceLevel: NonNullable<PreferencePatch['experienceLevel']>; learningGoal?: string; plainReading?: boolean; focusMinutes?: number; weeklySessionTarget?: number | null }) {
    const existing = await this.prisma.learnerPreference.findUnique({ where: { userId } });
    const { learningGoal, ...prefs } = input;
    const data = { ...Object.fromEntries(Object.entries(prefs).filter(([, v]) => v !== undefined)), onboardingCompletedAt: existing?.onboardingCompletedAt ?? new Date() };
    await this.prisma.$transaction(async (tx) => {
      await tx.learnerPreference.upsert({ where: { userId }, create: { userId, ...data }, update: data });
      if (learningGoal !== undefined) await tx.learnerProfile.upsert({ where: { userId }, create: { userId, learningGoal }, update: { learningGoal } });
    });
    return { ...(await this.get(userId)), startHere: input.experienceLevel === 'new_to_tech' };
  }

  private view(r: { plainReading: boolean; paperTheme: string; focusMinutes: number; breakMinutes: number; weeklySessionTarget: number | null; experienceLevel: string | null; onboardingCompletedAt: Date | null; readAloudCode: boolean; defaultMethod: { slug: string } | null }) {
    return {
      plainReading: r.plainReading, paperTheme: r.paperTheme, defaultMethod: r.defaultMethod?.slug ?? null,
      focusMinutes: r.focusMinutes, breakMinutes: r.breakMinutes, weeklySessionTarget: r.weeklySessionTarget,
      experienceLevel: r.experienceLevel, onboardingCompleted: r.onboardingCompletedAt !== null, readAloudCode: r.readAloudCode,
    };
  }
}
