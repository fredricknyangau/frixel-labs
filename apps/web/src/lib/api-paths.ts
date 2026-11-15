/**
 * API paths for apiGet/apiSend. They look like learner routes (`/learn/courses/...`) but are NOT pages and never move:
 * the web routes live in lib/routes.ts. Keeping them here keeps the "no /learn/ string outside routes.ts" guard honest.
 */
const seg = encodeURIComponent;

/** `/learn/courses/:course/lessons/:lesson`: the lesson payload; `/assessment` and `/progress` hang off it. */
export const lessonApiPath = (course: string, lesson: string) => `/learn/courses/${seg(course)}/lessons/${seg(lesson)}`;
