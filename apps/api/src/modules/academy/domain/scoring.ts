/**
 * Deterministic assessment scoring (docs 03 §3, §5, §7). Plain TypeScript:
 * no Nest, no Prisma, no randomness, no clock. The same answers always give the
 * same score, and the result never depends on the ORDER of options (answers
 * are option IDs, not positions), so shuffling in the UI cannot change scoring.
 */
export type QuestionType = 'single_choice' | 'multiple_select' | 'true_false' | 'debug_scenario' | 'explain_why';

/** explain_why is reflection evidence: never auto-scored, never part of an attempt. */
export const isScored = (type: string): boolean => type !== 'explain_why';

export interface ScorableQuestion {
  id: string;
  type: QuestionType;
  points: number;
  options: { id: string; isCorrect: boolean }[];
}

/** { [questionId]: selected option ids } */
export type Answers = Record<string, string[]>;

export interface QuestionResult {
  questionId: string;
  correct: boolean;
  pointsEarned: number;
  selectedOptionIds: string[];
  correctOptionIds: string[];
}

export interface ScoreResult {
  score: number;
  maxScore: number;
  percent: number;
  results: QuestionResult[];
}

/**
 * Validate the SHAPE of untrusted answers against the question set.
 * Returns problems (empty = valid). Every question needs an answer; every
 * option must belong to its question; no duplicates; single-answer types need
 * exactly one selection, multiple_select at least one.
 */
export function answerProblems(raw: unknown, questions: ScorableQuestion[]): string[] {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return ['answers must be an object keyed by question id'];
  const answers = raw as Record<string, unknown>;
  const problems: string[] = [];
  const known = new Map(questions.map((q) => [q.id, q]));

  for (const key of Object.keys(answers)) {
    if (!known.has(key)) problems.push(`unknown question "${key}"`);
  }
  for (const q of questions) {
    const value = answers[q.id];
    if (value === undefined) {
      problems.push(`question "${q.id}" has no answer`);
      continue;
    }
    if (!Array.isArray(value) || value.some((v) => typeof v !== 'string')) {
      problems.push(`answer for "${q.id}" must be an array of option ids`);
      continue;
    }
    const ids = value as string[];
    const valid = new Set(q.options.map((o) => o.id));
    if (new Set(ids).size !== ids.length) problems.push(`answer for "${q.id}" repeats an option`);
    if (ids.some((id) => !valid.has(id))) problems.push(`answer for "${q.id}" includes an option that does not belong to it`);
    if (q.type !== 'multiple_select' && ids.length !== 1) problems.push(`question "${q.id}" needs exactly one selection`);
    if (q.type === 'multiple_select' && ids.length < 1) problems.push(`question "${q.id}" needs at least one selection`);
  }
  return problems;
}

/** Score validated answers. A question is all-or-nothing: the selected SET must equal the correct SET. */
export function scoreAttempt(questions: ScorableQuestion[], answers: Answers): ScoreResult {
  let score = 0;
  let maxScore = 0;
  const results: QuestionResult[] = questions.map((q) => {
    const selected = [...(answers[q.id] ?? [])].sort(); // sorted: output must not depend on click/option order
    const correctIds = q.options.filter((o) => o.isCorrect).map((o) => o.id).sort();
    const correct = selected.length === correctIds.length && correctIds.every((id) => selected.includes(id));
    maxScore += q.points;
    if (correct) score += q.points;
    return { questionId: q.id, correct, pointsEarned: correct ? q.points : 0, selectedOptionIds: selected, correctOptionIds: correctIds };
  });
  const percent = maxScore === 0 ? 0 : Math.floor((score * 100) / maxScore);
  return { score, maxScore, percent, results };
}

export function hasPassed(percent: number, passMarkPercent: number): boolean {
  return percent >= passMarkPercent;
}
