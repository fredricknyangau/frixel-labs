export type NodeState = "not_started" | "in_progress" | "completed" | "locked" | "optional";

export type Dashboard = {
  courses: {
    slug: string; title: string; summary: string; statusLabel: string | null; reviewStatus: string;
    progress: { completed: number; total: number }; state: NodeState;
    resume: { lessonSlug: string; title: string } | null;
  }[];
  continue: { courseSlug: string; courseTitle: string; lessonSlug: string; title: string } | null;
  next: { courseSlug: string; lessonSlug: string; title: string; moduleTitle: string; estimatedMinutes: number; outcomes: string[]; hasAssessment: boolean; inProgress: boolean } | null;
  path: { slug: string; title: string; outcome: string; statusLabel: string | null; completed: number; total: number; courses: { slug: string; title: string; optional: boolean; enrolled: boolean; completed: number; total: number }[] } | null;
  evidence: { courseSlug: string; lessonSlug: string; title: string; attempts: number; first: { percent: number; passed: boolean; at: string }; latest: { percent: number; passed: boolean; at: string } }[];
  revisit: { courseSlug: string; lessonSlug: string; title: string; reason: "latest_not_passed" | "missed_first_attempt"; sectionRef: string | null; missed: number }[];
  capstone: { slug: string; title: string; started: boolean; accepted: number; total: number; current: { stage: number; key: string; title: string; status: string } | null } | null;
};

export type MilestoneRef = { key: string; stage: number; title: string };

export type OutlineLesson = {
  slug: string; title: string; estimatedMinutes: number; outcomes: string[]; hasAssessment: boolean;
  state: NodeState; requires: { slug: string; title: string }[]; milestones: MilestoneRef[];
};

export type Outline = {
  course: { slug: string; title: string; summary: string; outcomes: string[]; estimateMinutes: number; statusLabel: string | null; reviewStatus: string; locked: boolean; unmetCourses: { slug: string; title: string }[] };
  progress: { completed: number; total: number };
  resume: { lessonSlug: string; title: string; reason: string } | null;
  roadmap: {
    slug: string; title: string; statusLabel: string | null; outcome: string;
    capstone: null | { slug: string; title: string; started: boolean; milestones: { stage: number; key: string; title: string; status: string | null; lessons: { slug: string; title: string }[] }[] };
    nodes: { slug: string; title: string; outcomes: string[]; estimateMinutes: number; optional: boolean; enrolled: boolean; current: boolean; state: NodeState }[];
  }[];
  modules: { slug: string; title: string; summary: string; lessons: OutlineLesson[] }[];
};

export type LessonPayload = {
  course: { slug: string; title: string };
  module: { title: string };
  lesson: {
    /** The lesson's id and its short display code ("02.1", null when the module has no numeric prefix). */
    id: string; code: string | null;
    slug: string; title: string; estimatedMinutes: number; version: number; lessonVersionId: string;
    outcomes: string[]; prerequisites: string[]; bodyHtml: string; summaryHtml: string; nextStepHtml: string;
    toc: { id: string; text: string; level: number }[]; reviewStatus: string;
    position: { index: number; total: number };
    setupGuide: { slug: string; title: string } | null;
    milestones: (MilestoneRef & { href: string })[];
  };
  assessment: { questionCount: number; passMarkPercent: number; attemptsAllowed: number | null } | null;
  progress: { status: string };
  previous: { slug: string; title: string; state: NodeState } | null;
  next: { slug: string; title: string; state: NodeState } | null;
};

export type AssessmentPayload = {
  lessonVersionId: string; passMarkPercent: number; attemptsAllowed: number | null; attemptsUsed: number; shuffleOptions: boolean;
  questions: { id: string; position: number; type: "single_choice" | "multiple_select" | "true_false" | "debug_scenario" | "explain_why"; points: number; promptHtml: string; options: { id: string; labelHtml: string }[] }[];
};

/** A missed question carries NO correctOptionIds / explanationHtml until the server opens the answers. */
export type QuestionFeedbackData = {
  questionId: string; correct: boolean; selectedOptionIds: string[]; sectionRef: string; outcomeRefs: number[];
  correctOptionIds?: string[]; explanationHtml?: string; hintHtml: string | null; optionFeedback: { optionId: string; html: string }[];
};

export type AttemptView = {
  id: string; lessonVersionId: string; score: number; maxScore: number; percent: number; passed: boolean; createdAt: string;
  number: number; revealed: boolean; canReveal: boolean;
  questions: QuestionFeedbackData[];
};

export type ProgressView = { status: string; viewed: boolean; understood: boolean; completed: boolean; hasAssessment: boolean };

export type Guide = {
  slug: string; title: string; summary: string; owner: string; reviewer: string | null; reviewStatus: string; lastVerified: string | null;
  testedVersions: string[]; platforms: { id: string; label: string; verified: boolean; note?: string }[]; bodyHtml: string; toc: { id: string; text: string; level: number }[];
};

export type Submission = { id: string; version: number; links: string[]; notes: string; submittedAt: string; review: null | { reviewer: string; decision: string; scores: Record<string, number>; feedback: string; reviewedAt: string } };
export type CapstonePayload = {
  definition: { slug: string; title: string; brief: string; level: string; clientBrief?: ClientBrief | null };
  stages: { stage: number; key: string; title: string; evidence: string }[];
  project: null | { id: string; title: string; summary: string; milestones: { stage: number; key: string; status: "not_started" | "submitted" | "revision_requested" | "accepted"; latestSubmission?: Submission }[] };
};

export type ClientBrief = {
  fictional: true; client: string; problem: string; users: string[]; constraints: string[]; acceptance_criteria: string[];
  milestones: { stage: string; deliverable: string }[]; decision_record_template: string; ai_disclosure_template: string;
};
