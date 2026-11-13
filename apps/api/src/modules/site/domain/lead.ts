/** Company-site lead rules (ADR-0023). Plain TypeScript. */
export const LEAD_STAGES = ['exploring', 'planning', 'building', 'production', 'not_sure'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

export const LEAD_STATUSES = ['new', 'contacted', 'closed'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

/** Same limit as access requests: 5 per IP hash per hour, then 429. */
export const LEAD_IP_LIMIT = { max: 5, windowMs: 3_600_000 } as const;

/** Leads are deleted 12 months after their last update. */
export const LEAD_RETENTION_MONTHS = 12;
export const LEAD_PURGE_EVERY_MS = 86_400_000;

export function leadRetentionCutoff(now: Date): Date {
  const cutoff = new Date(now);
  cutoff.setUTCMonth(cutoff.getUTCMonth() - LEAD_RETENTION_MONTHS);
  return cutoff;
}
