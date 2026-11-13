import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { OutboxService, requestReceivedEmail, staffNewRequestText } from '../../platform/index.js';
import { courseKey, csvRow, hashIp, IP_LIMIT, windowBucket } from '../domain/access-request.js';

export interface AccessRequestInput {
  name: string; email: string; courseSlug?: string; experienceLevel: string; hoursPerWeek: string; device: string;
  motivation: string; consent: boolean; website?: string; // `website` is the honeypot: real people never fill it
}

@Injectable()
export class AccessRequestService {
  constructor(private readonly prisma: PrismaService, private readonly config: AppConfig, private readonly outbox: OutboxService) {}

  /**
   * Always answers the same way (202) whether or not the email already exists, so the form cannot be used to
   * discover who has applied. Duplicates (same email + course in a 30-day bucket) are absorbed by the unique key.
   */
  async submit(input: AccessRequestInput, ip: string): Promise<{ accepted: true }> {
    if (!input.consent) throw AppError.validation('Please tick the consent box', { consent: ['required'] });
    if (input.website && input.website.trim() !== '') return { accepted: true }; // honeypot: pretend success, store nothing
    const now = new Date();
    const ipHash = hashIp(ip, this.config.accessRequestIpSalt);
    const recent = await this.prisma.accessRequest.count({ where: { ipHash, createdAt: { gte: new Date(now.getTime() - IP_LIMIT.windowMs) } } });
    if (recent >= IP_LIMIT.max) throw new AppError(429, 'rate_limited', 'Too many requests. Please try again later.', undefined, { 'Retry-After': '3600' });
    const name = input.name.trim();
    const email = input.email.trim();
    const bucket = windowBucket(now);
    const key = courseKey(input.courseSlug);
    const isNew = await this.prisma.$transaction(async (tx) => {
      // `count` is the number of rows actually inserted: 0 means the unique key absorbed a duplicate.
      const { count } = await tx.accessRequest.createMany({
        data: [{
          name, email, courseSlug: input.courseSlug ?? null, courseKey: key,
          experienceLevel: input.experienceLevel, hoursPerWeek: input.hoursPerWeek, device: input.device, motivation: input.motivation.trim(),
          consentAt: now, windowBucket: bucket, ipHash,
        }],
        skipDuplicates: true,
      });
      if (count !== 1) return false;
      const row = await tx.accessRequest.findUniqueOrThrow({ where: { email_courseKey_windowBucket: { email, courseKey: key, windowBucket: bucket } }, select: { id: true } });
      // Only a new row enqueues anything, in the same transaction, so a rollback leaves no message behind.
      await this.outbox.enqueueEmail(tx, { kind: 'request_received', dedupeKey: `request_received:${row.id}`, to: email, build: (c) => requestReceivedEmail({ siteUrl: c.siteUrl, name }) });
      await this.outbox.enqueueTelegram(tx, {
        kind: 'staff_new_request',
        dedupeKey: `staff_new_request:${row.id}`,
        text: (c) => staffNewRequestText({ name, courseSlug: input.courseSlug ?? null, experienceLevel: input.experienceLevel, adminUrl: c.adminUrl }),
      });
      return true;
    });
    if (isNew) this.outbox.kick();
    return { accepted: true };
  }

  // ----- operator side (CLI) ------------------------------------------------
  list() {
    return this.prisma.accessRequest.findMany({ orderBy: { createdAt: 'desc' }, select: { id: true, name: true, email: true, courseSlug: true, experienceLevel: true, hoursPerWeek: true, device: true, motivation: true, createdAt: true } });
  }

  async exportCsv(): Promise<string> {
    const rows = await this.prisma.accessRequest.findMany({ orderBy: { createdAt: 'asc' } }); // ipHash is deliberately NOT exported
    const header = ['created_at', 'name', 'email', 'course', 'experience_level', 'hours_per_week', 'device', 'motivation', 'consent_at'];
    return [csvRow(header), ...rows.map((r) => csvRow([r.createdAt.toISOString(), r.name, r.email, r.courseSlug, r.experienceLevel, r.hoursPerWeek, r.device, r.motivation, r.consentAt.toISOString()]))].join('\n') + '\n';
  }
}
