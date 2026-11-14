import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../../core/database/prisma.service.js';
import { AppError } from '../../../../core/errors/app-error.js';
import { toolUnlocks, type JourneyTool } from '../../domain/journey.js';

/** Which learner tools are open (journey v2). Computed from the learner's own rows on every call; nothing is cached or stored. */
@Injectable()
export class JourneyService {
  constructor(private readonly prisma: PrismaService) {}

  async unlocks(userId: string) {
    const [sessionsCompleted, quizAttempts] = await Promise.all([
      this.prisma.studySession.count({ where: { userId, status: 'completed' } }),
      this.prisma.assessmentAttempt.count({ where: { userId } }),
    ]);
    return toolUnlocks({ sessionsCompleted, quizAttempts });
  }

  /** 403 `tool_locked` with what opens it. A locked tool is a step not reached yet, not a secret, so 403 (not 404) is right. */
  async assertOpen(userId: string, tool: JourneyTool) {
    const s = (await this.unlocks(userId))[tool];
    if (!s.open) throw AppError.toolLocked({ tool, opensWhen: s.opensWhen, have: s.have, need: s.need });
  }
}
