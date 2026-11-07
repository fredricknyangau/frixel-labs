/**
 * Capstone rules (docs 09). Plain TypeScript, no Nest/Prisma.
 * The 8 SDLC stages and the 4-level rubric come straight from docs 09 §3 and §7.
 */
export const STAGES = [
  { stage: 1, key: 'discovery', title: 'Discovery', evidence: 'Problem statement, target-user description, discovery notes, validation assumptions.' },
  { stage: 2, key: 'requirements', title: 'Requirements', evidence: 'Prioritised backlog, acceptance criteria, scope decision.' },
  { stage: 3, key: 'design', title: 'Design', evidence: 'Architecture diagram, schema/design artefacts, key technical decisions.' },
  { stage: 4, key: 'development', title: 'Development', evidence: 'Git history, working increments, README, code and review evidence.' },
  { stage: 5, key: 'verification', title: 'Verification', evidence: 'Test plan, automated test results, defect log, quality checklist.' },
  { stage: 6, key: 'release', title: 'Release', evidence: 'Deployed URL or release artefact, deployment notes, release record.' },
  { stage: 7, key: 'operations', title: 'Operations', evidence: 'Monitoring/log evidence (redacted), backup/recovery note, incident or maintenance record.' },
  { stage: 8, key: 'evaluation', title: 'Evaluation', evidence: 'Demo, technical walkthrough, reflection, next-iteration backlog.' },
] as const;

export const RUBRIC = [
  'problem_understanding', 'requirements', 'design_judgement', 'implementation', 'verification',
  'security_privacy', 'release', 'operations', 'ownership_explanation', 'reflection',
] as const;
export type RubricDimension = (typeof RUBRIC)[number];
export type MilestoneStatus = 'not_started' | 'submitted' | 'revision_requested' | 'accepted';

/** Learners may submit (or resubmit) only when nothing is waiting for review and it is not yet accepted. */
export function canSubmit(status: MilestoneStatus): boolean {
  return status === 'not_started' || status === 'revision_requested';
}

export function linkProblems(links: unknown): string[] {
  if (!Array.isArray(links)) return ['links must be an array'];
  const out: string[] = [];
  if (links.length > 5) out.push('at most 5 links');
  for (const l of links) {
    if (typeof l !== 'string' || l.length > 500) { out.push('each link must be a string of at most 500 characters'); continue; }
    try {
      const u = new URL(l);
      if (u.protocol !== 'https:' && u.protocol !== 'http:') out.push(`only http(s) links are allowed: ${l.slice(0, 40)}`);
      if (u.username || u.password) out.push('links must not contain credentials');
    } catch { out.push(`not a valid URL: ${l.slice(0, 40)}`); }
  }
  return out;
}

/**
 * A review needs at least one rubric score (1-4). An "accepted" decision cannot
 * carry a score of 1 ("insufficient evidence"): docs 09 §7 says that must trigger revision.
 */
export function reviewProblems(decision: string, scores: unknown): string[] {
  const out: string[] = [];
  if (decision !== 'accepted' && decision !== 'revision_requested') out.push('decision must be accepted or revision_requested');
  if (typeof scores !== 'object' || scores === null || Array.isArray(scores)) return [...out, 'scores must be an object'];
  const entries = Object.entries(scores);
  if (entries.length === 0) out.push('at least one rubric score is required');
  for (const [k, v] of entries) {
    if (!(RUBRIC as readonly string[]).includes(k)) out.push(`unknown rubric dimension "${k}"`);
    if (!Number.isInteger(v) || (v as number) < 1 || (v as number) > 4) out.push(`score for "${k}" must be an integer 1-4`);
    if (decision === 'accepted' && v === 1) out.push(`"${k}" scored 1 (insufficient evidence): request a revision instead`);
  }
  return out;
}
