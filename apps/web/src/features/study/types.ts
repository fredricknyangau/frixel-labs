export type Prefs = {
  plainReading: boolean; paperTheme: "cream" | "graph"; defaultMethod: string | null; focusMinutes: 12 | 25 | 50; breakMinutes: 3 | 5 | 10;
  weeklySessionTarget: number; experienceLevel: "new_to_tech" | "some_experience" | "working_developer" | null; onboardingCompleted: boolean; readAloudCode: boolean;
};
export type Block = { id: string; sessionId: string; kind: "focus" | "break"; state: "running" | "paused" | "completed" | "cancelled"; plannedEndAt: string; remainingMs: number; serverNow: string };
export type Method = { id: string; slug: string; name: string; bestFor: string; howTo: string };
export type Trial = { id: string; status: "trying" | "kept" | "dropped"; sessionsTarget: number; sessionsRated: number; method: { id: string; slug: string; name: string }; sessions: { sessionId: string; rating: "helped" | "somewhat" | "not"; quiz: { attempts: number; bestPercent: number; passed: boolean } | null }[] };
export type Session = { id: string; status: string; goalText: string; lessonId: string | null; method: { id: string; slug: string; name: string } | null; activeBlock: Block | null; recap: { focusBlocksCompleted: number; focusMinutes: number; quiz: { attempts: number; passed: boolean; bestPercent: number } | null } };
export type JournalEntry = { id: string; sessionId: string | null; learned: string; hard: string; next: string; createdAt: string };
export type Overview = {
  today: string; focus: { minutes: number[]; total: number; todayIndex: number; daysStudied: number };
  firstTry: { right: number; total: number }; lessonsDone: number; sessionsCompleted: number;
  journal: { id: string; createdAt: string; lesson: { title: string; code: string | null } | null; text: string }[];
  lastFuzzyLine: string | null; lastMethod: string | null;
  methods: { slug: string; name: string; right: number; total: number; sessions: number }[];
};
export type ReviewItem = { id: string; box: number; question: { id: string; type: string; promptHtml: string; options: { id: string; labelHtml: string }[] }; lesson: { slug: string; title: string; courseSlug: string; sectionRef: string } };
export type Week = {
  sessionsDone: number; sessionTarget: number; reviewDue: number; next: { courseSlug: string; lessonSlug: string; title: string; lessonId: string; code: string | null } | null;
  welcomeBack: null | { lastLesson: { courseSlug: string; lessonSlug: string; title: string } | null; reviewDue: number; suggestedSession: { minutes: number; lesson: { courseSlug: string; lessonSlug: string; title: string; lessonId: string; code: string | null } | null } };
};
export type MapLesson = { id: string; slug: string; title: string; moduleTitle: string; moduleSlug: string; moduleSummary: string; code: string | null; state: string; isNext: boolean; estimatedMinutes: number; outcomes: string[]; requires: { id: string; title: string }[]; capstoneMilestones: string[]; competencies: { slug: string; title: string; jobTask: string }[]; whyNext: string | null; twigs: { id: string; text: string }[] };
export type PathMap = { path: { slug: string; title: string; outcome: string }; capstone: { slug: string; title: string } | null; courses: { slug: string; title: string; optional: boolean; enrolled: boolean; lessons: MapLesson[] }[] };
