export type Prefs = {
  plainReading: boolean; paperTheme: "cream" | "graph"; defaultMethod: string | null; focusMinutes: number; breakMinutes: number;
  /** null = "No target" (ADR-0024). */
  weeklySessionTarget: number | null; experienceLevel: "new_to_tech" | "some_experience" | "working_developer" | null; onboardingCompleted: boolean; readAloudCode: boolean;
};
export type Block = { id: string; sessionId: string; kind: "focus" | "break"; state: "running" | "paused" | "completed" | "cancelled"; startedAt: string; plannedEndAt: string; pausedAt: string | null; pausedTotalMs: number; remainingMs: number; serverNow: string };
/** The answer of POST /academy/me/blocks/:id/finish. */
export type FinishedBlock = Block & { outcome: "completed" | "cancelled" };
export type Method = { id: string; slug: string; name: string; bestFor: string; howTo: string };
export type Trial = { id: string; status: "trying" | "kept" | "dropped"; sessionsTarget: number; sessionsRated: number; method: { id: string; slug: string; name: string }; sessions: { sessionId: string; rating: "helped" | "somewhat" | "not"; quiz: { attempts: number; bestPercent: number; passed: boolean } | null }[] };
export type SessionSteps = { plan: boolean; focus: boolean; check: boolean; reflect: boolean };
export type Session = { id: string; status: string; goalText: string; plannedMinutes: number; steps: SessionSteps; /** The step the learner is on; "done" once all four are. */ step: "plan" | "focus" | "check" | "reflect" | "done"; /** Decided by the server: `focus` is true when the Focus step can be completed ("check me"). The screen only follows it. */ unlocked: { focus: boolean }; lessonId: string | null; /** Where the lesson stands after the session was logged (null for an own session). */ lesson: { courseSlug: string; slug: string; title: string; viewed: boolean; understood: boolean; completed: boolean } | null; method: { id: string; slug: string; name: string } | null; activeBlock: Block | null; recap: { focusBlocksCompleted: number; focusMinutes: number; quiz: { attempts: number; passed: boolean; bestPercent: number } | null } };
export type JournalEntry = { id: string; sessionId: string | null; learned: string; hard: string; next: string; createdAt: string };
export type Overview = {
  today: string; focus: { minutes: number[]; total: number; todayIndex: number; daysStudied: number };
  firstTry: { right: number; total: number }; lessonsDone: number; sessionsCompleted: number;
  journal: { id: string; createdAt: string; lesson: { title: string; code: string | null } | null; text: string }[];
  lastFuzzyLine: string | null; lastMethod: string | null;
  methods: { slug: string; name: string; right: number; total: number; sessions: number }[];
};
export type ReviewItem = { id: string; box: number; question: { id: string; type: string; promptHtml: string; options: { id: string; labelHtml: string }[] }; lesson: { slug: string; title: string; courseSlug: string; sectionRef: string } };
export type StudyWindow = { id: string; weekday: number; start: string; end: string };
export type NextWindow = { weekday: number; start: string; end: string; now: boolean };
export type Week = {
  /** Monday 00:00 in the learner's zone. */
  weekStart: string; timeZone: string; nextWindow: NextWindow | null;
  /** null = no target: show the count only. */
  sessionsDone: number; sessionTarget: number | null; reviewDue: number; next: { courseSlug: string; lessonSlug: string; title: string; lessonId: string; code: string | null } | null;
  welcomeBack: null | { lastLesson: { courseSlug: string; lessonSlug: string; title: string } | null; reviewDue: number; suggestedSession: { minutes: number; lesson: { courseSlug: string; lessonSlug: string; title: string; lessonId: string; code: string | null } | null } };
};
export type MapLesson = { id: string; slug: string; title: string; moduleTitle: string; moduleSlug: string; moduleSummary: string; code: string | null; state: string; isNext: boolean; estimatedMinutes: number; outcomes: string[]; requires: { id: string; title: string }[]; capstoneMilestones: string[]; competencies: { slug: string; title: string; jobTask: string }[]; whyNext: string | null; twigs: { id: string; text: string }[] };
export type PathMap = { path: { slug: string; title: string; outcome: string }; capstone: { slug: string; title: string } | null; courses: { slug: string; title: string; optional: boolean; enrolled: boolean; lessons: MapLesson[] }[] };

export type Situation = "student" | "employed_in_tech" | "employed_other" | "self_employed" | "looking_for_work" | "other";
export type Profile = {
  displayName: string; email: string; bio: string; learningGoal: string; situation: Situation | null; location: string;
  links: { github: string | null; linkedin: string | null; website: string | null }; timeZone: string; windows: StudyWindow[];
  summary: { courses: number; lessonsCompleted: number; focusMinutesThisWeek: number; sessionsThisWeek: number; weeklyTarget: number | null };
};
export type FeedbackStatus = "received" | "planned" | "done" | "not_planned";
export type FeedbackItem = { id: string; text: string; page: string; createdAt: string; status: FeedbackStatus; updatedAt: string };
export type OwnSession = { id: string; createdAt: string; lastSeenAt: string; expiresAt: string; current: boolean };
/** Learner tools that open one step at a time (journey v2). `have`/`need` drive "2 more sessions". */
export type ToolState = { open: boolean; opensWhen: string; have: number; need: number };
export type Unlocks = { journal: ToolState; review: ToolState; method: ToolState };
