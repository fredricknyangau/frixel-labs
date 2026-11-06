import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { PrismaService } from '../../../core/database/prisma.service.js';
import { AppError } from '../../../core/errors/app-error.js';
import { courseKey, csvRow, hashIp, IP_LIMIT, windowBucket } from '../domain/access-request.js';

export interface AccessRequestInput {
  name: string; email: string; courseSlug?: string; experienceLevel: string; hoursPerWeek: string; device: string;
  motivation: string; consent: boolean; website?: string; // `website` is the honeypot: real people never fill it
}

@Injectable()
export class AccessRequestService {
  constructor(private readonly prisma: PrismaService, private readonly config: AppConfig) {}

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
    await this.prisma.accessRequest.createMany({
      data: [{
        name: input.name.trim(), email: input.email.trim(), courseSlug: input.courseSlug ?? null, courseKey: courseKey(input.courseSlug),
        experienceLevel: input.experienceLevel, hoursPerWeek: input.hoursPerWeek, device: input.device, motivation: input.motivation.trim(),
        consentAt: now, windowBucket: windowBucket(now), ipHash,
      }],
      skipDuplicates: true,
    });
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
