/**
 * API paths for apiGet/apiSend. They look like learner routes (`/learn/courses/...`) but are NOT pages and never move:
 * the web routes live in lib/routes.ts. Keeping them here keeps the "no /learn/ string outside routes.ts" guard honest.
 */
const seg = encodeURIComponent;

/** `/learn/courses/:course/lessons/:lesson`: the lesson payload; `/assessment`, `/progress` and the rest hang off it. */
export const lessonApiPath = (course: string, lesson: string, rest = "") => `/learn/courses/${seg(course)}/lessons/${seg(lesson)}${rest}`;
export const courseApiPath = (course: string) => `/learn/courses/${seg(course)}`;
export const dashboardApiPath = () => "/learn/dashboard";
export const guideApiPath = (slug: string) => `/learn/guides/${seg(slug)}`;
/** `/learn/capstone/:slug` and what hangs off it (`/project`, `/milestones/2/submissions`, `/decision-records`, ...). */
export const capstoneApiPath = (slug: string, rest = "") => `/learn/capstone/${seg(slug)}${rest}`;
export const reflectionRatingApiPath = (id: string) => `/learn/reflections/${seg(id)}/rating`;
