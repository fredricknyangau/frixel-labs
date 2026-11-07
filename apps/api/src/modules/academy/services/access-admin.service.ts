import { Injectable } from '@nestjs/common';
import { AppError } from '../../../core/errors/app-error.js';
import { LearnerRepository } from '../repositories/learner.repository.js';

/** Operator-facing access control (CLI only). Takes a userId: Academy never looks users up in Identity's tables. */
@Injectable()
export class AccessAdminService {
  constructor(private readonly repo: LearnerRepository) {}

  async grant(userId: string, courseSlug: string, grantedBy: string) {
    const course = await this.repo.findCourseBySlug(courseSlug);
    if (!course) throw AppError.notFound(`No course "${courseSlug}"`);
    return this.repo.grant(course.id, userId, grantedBy);
  }

  async revoke(userId: string, courseSlug: string) {
    const course = await this.repo.findCourseBySlug(courseSlug);
    if (!course) throw AppError.notFound(`No course "${courseSlug}"`);
    return (await this.repo.revoke(course.id, userId, new Date())).count;
  }
}
