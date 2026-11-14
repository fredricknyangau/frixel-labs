/**
 * The learner journey opens tools one step at a time (journey v2). Each tool opens on evidence from the learner's own rows,
 * never on a date or a flag someone can set: the first completed study session opens the journal, the first quiz attempt
 * opens spaced review, three completed sessions open the method trial. Once open a tool stays open, because the evidence
 * (completed sessions, attempts) is never deleted by the learner.
 *
 * Writes that a step of the guided session makes itself (the reflect step's journal entry) are not gated here: the journal
 * PAGE is what opens later. Pure function so the rules are unit-tested without a database.
 */
export const JOURNEY_TOOLS = ['journal', 'review', 'method'] as const;
export type JourneyTool = (typeof JOURNEY_TOOLS)[number];

export type JourneyFacts = { sessionsCompleted: number; quizAttempts: number };

type Rule = { fact: keyof JourneyFacts; need: number; opensWhen: string };
export const JOURNEY_RULES: Record<JourneyTool, Rule> = {
  journal: { fact: 'sessionsCompleted', need: 1, opensWhen: 'Opens after your first study session' },
  review: { fact: 'quizAttempts', need: 1, opensWhen: 'Opens after your first quiz' },
  method: { fact: 'sessionsCompleted', need: 3, opensWhen: 'Opens after three study sessions' },
};

export type ToolState = { open: boolean; opensWhen: string; have: number; need: number };

export function toolUnlocks(f: JourneyFacts): Record<JourneyTool, ToolState> {
  const out = {} as Record<JourneyTool, ToolState>;
  for (const k of JOURNEY_TOOLS) {
    const r = JOURNEY_RULES[k];
    const n = f[r.fact];
    const have = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
    out[k] = { open: have >= r.need, opensWhen: r.opensWhen, have: Math.min(have, r.need), need: r.need };
  }
  return out;
}
