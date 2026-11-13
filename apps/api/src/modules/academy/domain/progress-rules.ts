/**
 * Rules for locking, completion and "resume". Pure functions so every rule is
 * unit-tested without a database. The server applies them; the UI only displays
 * the results.
 */
export type LessonState = 'not_started' | 'in_progress' | 'completed' | 'locked';

export interface OutlineLesson {
  id: string;
  position: number;
  /** ids of lessons that must be completed first */
  requires: string[];
}

export interface ProgressSnapshot {
  status: 'not_started' | 'in_progress' | 'completed';
  lastViewedAt: Date | null;
}

/**
 * Path order (slice E7): in a learning path lesson n+1 stays locked until lesson n is complete (a lesson with a quiz is
 * complete only once the quiz is passed: see isCompletable). Returns lessonId -> the earlier lesson that blocks it.
 * `lessons` must be in course order. A learner who already has progress on a lesson, or on any later one, keeps access
 * to it: nobody loses work they already reached.
 */
export function pathOrderBlocks(lessons: OutlineLesson[], progress: Map<string, ProgressSnapshot>): Map<string, string> {
  const touched = (id: string) => { const p = progress.get(id); return !!p && (p.status !== 'not_started' || p.lastViewedAt !== null); };
  const blocks = new Map<string, string>();
  // reachedFrom[i]: some lesson at index >= i has progress, so lesson i is already behind the learner.
  const reachedFrom: boolean[] = new Array(lessons.length).fill(false);
  for (let i = lessons.length - 1; i >= 0; i--) reachedFrom[i] = touched(lessons[i]!.id) || (reachedFrom[i + 1] ?? false);
  for (let i = 1; i < lessons.length; i++) {
    const prev = lessons[i - 1]!;
    if (progress.get(prev.id)?.status === 'completed' || reachedFrom[i]) continue;
    blocks.set(lessons[i]!.id, prev.id);
  }
  return blocks;
}

/** Enrolment is not progress and progress is not mastery: state comes ONLY from progress rows + prerequisites. */
export function lessonStates(
  lessons: OutlineLesson[],
  progress: Map<string, ProgressSnapshot>,
  courseLocked = false,
  /** lessonId -> blocking earlier lesson, from pathOrderBlocks; empty for a course outside a path. */
  pathBlocks: ReadonlyMap<string, string> = new Map(),
): Map<string, LessonState> {
  const done = (id: string) => progress.get(id)?.status === 'completed';
  const states = new Map<string, LessonState>();
  for (const lesson of lessons) {
    if (done(lesson.id)) states.set(lesson.id, 'completed'); // history is never erased by a later lock
    else if (courseLocked || lesson.requires.some((r) => !done(r)) || pathBlocks.has(lesson.id)) states.set(lesson.id, 'locked');
    else states.set(lesson.id, progress.get(lesson.id)?.status === 'in_progress' ? 'in_progress' : 'not_started');
  }
  return states;
}

/** Which required lessons are still incomplete (empty = the lesson is open). */
export function unmetPrerequisites(lesson: OutlineLesson, progress: Map<string, ProgressSnapshot>): string[] {
  return lesson.requires.filter((r) => progress.get(r)?.status !== 'completed');
}

/**
 * Completion = viewed AND confirmed ("mark as understood"), plus a passed
 * assessment when the lesson has one (docs 02 §6).
 */
export function isCompletable(input: { viewed: boolean; understood: boolean; hasAssessment: boolean; assessmentPassed: boolean }): boolean {
  return input.viewed && input.understood && (!input.hasAssessment || input.assessmentPassed);
}

/**
 * Resume = the lesson the learner should open next:
 *  1. the most recently viewed lesson that is in progress;
 *  2. otherwise the first lesson (in course order) that is open and not completed;
 *  3. otherwise null (course finished, or everything left is locked).
 */
export function resumeLessonId(
  lessons: OutlineLesson[],
  progress: Map<string, ProgressSnapshot>,
  states: Map<string, LessonState>,
): string | null {
  const inProgress = lessons
    .filter((l) => states.get(l.id) === 'in_progress')
    .sort((a, b) => (progress.get(b.id)?.lastViewedAt?.getTime() ?? 0) - (progress.get(a.id)?.lastViewedAt?.getTime() ?? 0));
  if (inProgress[0]) return inProgress[0].id;
  const next = [...lessons].sort((a, b) => a.position - b.position).find((l) => states.get(l.id) === 'not_started');
  return next?.id ?? null;
}
