export type NodeState = "not_started" | "in_progress" | "completed" | "locked" | "optional";

export type Dashboard = {
  courses: {
    slug: string; title: string; summary: string; statusLabel: string | null; reviewStatus: string;
    progress: { completed: number; total: number }; state: NodeState;
    resume: { lessonSlug: string; title: string } | null;
  }[];
  continue: { courseSlug: string; courseTitle: string; lessonSlug: string; title: string } | null;
};

export type OutlineLesson = {
  slug: string; title: string; estimatedMinutes: number; outcomes: string[]; hasAssessment: boolean;
  state: NodeState; requires: { slug: string; title: string }[];
};

export type Outline = {
  course: { slug: string; title: string; summary: string; outcomes: string[]; estimateMinutes: number; statusLabel: string | null; reviewStatus: string; locked: boolean; unmetCourses: { slug: string; title: string }[] };
  progress: { completed: number; total: number };
  resume: { lessonSlug: string; title: string } | null;
  roadmap: { slug: string; title: string; statusLabel: string | null; capstone: { slug: string; title: string } | null; nodes: { slug: string; title: string; outcomes: string[]; estimateMinutes: number; optional: boolean; enrolled: boolean; current: boolean; state: NodeState }[] }[];
  modules: { slug: string; title: string; summary: string; lessons: OutlineLesson[] }[];
};

export type LessonPayload = {
  course: { slug: string; title: string };
  module: { title: string };
  lesson: {
    slug: string; title: string; estimatedMinutes: number; version: number; lessonVersionId: string;
    outcomes: string[]; prerequisites: string[]; bodyHtml: string; summaryHtml: string; nextStepHtml: string;
    toc: { id: string; text: string; level: number }[]; reviewStatus: string;
  };
  assessment: { questionCount: number; passMarkPercent: number; attemptsAllowed: number | null } | null;
  progress: { status: string };
  previous: { slug: string; title: string; state: NodeState } | null;
  next: { slug: string; title: string; state: NodeState } | null;
};

export type AssessmentPayload = {
  lessonVersionId: string; passMarkPercent: number; attemptsAllowed: number | null; attemptsUsed: number; shuffleOptions: boolean;
  questions: { id: string; position: number; type: "single_choice" | "multiple_select" | "true_false"; points: number; promptHtml: string; options: { id: string; labelHtml: string }[] }[];
};

export type AttemptView = {
  id: string; lessonVersionId: string; score: number; maxScore: number; percent: number; passed: boolean; createdAt: string;
  questions: { questionId: string; correct: boolean; selectedOptionIds: string[]; correctOptionIds: string[]; explanationHtml: string; sectionRef: string; outcomeRefs: number[] }[];
};

export type ProgressView = { status: string; viewed: boolean; understood: boolean; completed: boolean; hasAssessment: boolean };

export type Submission = { id: string; version: number; links: string[]; notes: string; submittedAt: string; review: null | { reviewer: string; decision: string; scores: Record<string, number>; feedback: string; reviewedAt: string } };
export type CapstonePayload = {
  definition: { slug: string; title: string; brief: string; level: string };
  stages: { stage: number; key: string; title: string; evidence: string }[];
  project: null | { id: string; title: string; summary: string; milestones: { stage: number; key: string; status: "not_started" | "submitted" | "revision_requested" | "accepted"; latestSubmission?: Submission }[] };
};
