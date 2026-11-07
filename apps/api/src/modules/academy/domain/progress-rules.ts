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

/** Enrolment is not progress and progress is not mastery: state comes ONLY from progress rows + prerequisites. */
export function lessonStates(
  lessons: OutlineLesson[],
  progress: Map<string, ProgressSnapshot>,
  courseLocked = false,
): Map<string, LessonState> {
  const done = (id: string) => progress.get(id)?.status === 'completed';
  const states = new Map<string, LessonState>();
  for (const lesson of lessons) {
    if (done(lesson.id)) states.set(lesson.id, 'completed'); // history is never erased by a later lock
    else if (courseLocked || lesson.requires.some((r) => !done(r))) states.set(lesson.id, 'locked');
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
