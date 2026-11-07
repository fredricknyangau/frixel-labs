import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../core/database/prisma.service.js';

/** Courses/paths in these states are visible in the PUBLIC catalogue. Drafts and retired items are not. */
export const LISTED_STATUSES = ['in_review', 'published'];

const latestVersion = { orderBy: { version: 'desc' as const }, take: 1 };

@Injectable()
export class CatalogueRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listPaths(limit: number, offset: number) {
    const where = { status: { in: LISTED_STATUSES } };
    const [items, total] = await Promise.all([
      this.prisma.learningPath.findMany({ where, orderBy: [{ status: 'desc' }, { title: 'asc' }], take: limit, skip: offset, include: { _count: { select: { courses: true } } } }),
      this.prisma.learningPath.count({ where }),
    ]);
    return { items, total };
  }

  findPath(slug: string) {
    return this.prisma.learningPath.findFirst({
      where: { slug, status: { in: LISTED_STATUSES } },
      include: {
        courses: {
          orderBy: { position: 'asc' },
          include: {
            course: {
              include: { versions: latestVersion, _count: { select: { lessons: true } }, prerequisites: { where: { lessonId: null, competency: { not: null } } } },
            },
          },
        },
        capstones: { select: { slug: true, title: true, brief: true, level: true }, take: 1 },
      },
    });
  }

  async listCourses(limit: number, offset: number) {
    const where = { status: { in: LISTED_STATUSES } };
    const [items, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        orderBy: { slug: 'asc' },
        take: limit,
        skip: offset,
        include: { versions: latestVersion, _count: { select: { lessons: true } } },
      }),
      this.prisma.course.count({ where }),
    ]);
    return { items, total };
  }

  findCourse(slug: string) {
    return this.prisma.course.findFirst({
      where: { slug, status: { in: LISTED_STATUSES } },
      include: {
        versions: latestVersion,
        modules: {
          orderBy: { position: 'asc' },
          include: {
            lessons: { orderBy: { position: 'asc' }, include: { versions: { ...latestVersion, select: { outcomes: true, reviewStatus: true, setupGuideSlug: true } } } },
          },
        },
        prerequisites: { include: { requiredCourse: { include: { versions: latestVersion } } } },
        paths: { include: { path: { select: { slug: true, title: true } } } },
      },
    });
  }
}
