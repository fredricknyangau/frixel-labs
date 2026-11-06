/**
 * Academy marketing copy. Every line is traceable to docs/04-product/academy (source noted per block).
 * Pilot excerpts are copied verbatim from content/academy/courses/relational-foundations (review_status: draft).
 */

// 00 §4 (discovery journey), §1 (five questions), §10 (positioning, audience priority)
export const STATUS_STRIP = "Pilot · free during the pilot · by invitation · lessons under technical review";
export const HERO = {
  title: "Study like an engineer.",
  serif: "Then prove it.",
  // docs 11 §1: the positioning sentence, verbatim
  whoFor: "Frixel Academy teaches you how to study like an engineer, then makes you prove it by shipping a real system and defending every decision.",
};

// 00 §10 "Initial audience priority"
export const SEGMENTS = [
  { who: "Self-taught developers", problem: "Your knowledge is fragmented.", solves: "A coherent path and feedback on your reasoning, so the pieces connect." },
  { who: "Early-career developers", problem: "You can build basic applications.", solves: "Stronger engineering judgement and production practices: testing, release and operations." },
  { who: "Beginners entering technology", problem: "A terminal, a package manager and Git are still new.", solves: "A separate foundations and developer-environment on-ramp, with clear prerequisites, vocabulary and safe setup instructions. Beginners are not excluded; the first release is not designed only around them." },
] as const;

// 00 §10 learning loop and 02 §2/§10 lesson structure
export const LOOP = [
  { step: "Goal", where: "What you will learn", note: "Two to five measurable outcomes at the top of every lesson.", live: true },
  { step: "Plan", where: "Plan a session", note: "Write your goal, pick outcomes and time. Every step is optional.", live: true },
  { step: "Understand", where: "Core explanation and worked example", note: "Short sections, code you can copy, real output.", live: true },
  { step: "Retrieve", where: "Think first", note: "A prompt before the explanation: try to recall it, then reveal.", live: true },
  { step: "Practise", where: "Try it and Check your understanding", note: "A small task and a short quiz with feedback.", live: true },
  { step: "Build", where: "Apply this to your capstone", note: "A link to the milestone the lesson supports. Always optional.", live: true },
  { step: "Explain", where: "Capstone walkthrough", note: "Explain, debug and change your own work when a milestone is reviewed.", live: true },
  { step: "Reflect", where: "Study journal", note: "Three short prompts. Private to you; nobody on the team can read it.", live: true },
  { step: "Review", where: "Key takeaways and the revisit list", note: "An author-written summary, and lessons to revisit on your dashboard.", live: true },
] as const;

// 09 §3: the 8 SDLC stages
export const STAGES = [
  { stage: 1, title: "Discovery", work: "Identify users, problem, context, existing alternatives, and constraints.", evidence: "Problem statement, target-user description, discovery notes, validation assumptions." },
  { stage: 2, title: "Requirements", work: "Define functional and non-functional requirements, user stories, acceptance criteria, MVP scope, and exclusions.", evidence: "Prioritised backlog, acceptance criteria, scope decision." },
  { stage: 3, title: "Design", work: "Design user flows, data model, API contracts, architecture, security and operational approach as appropriate.", evidence: "Architecture diagram, schema and design artefacts, key technical decisions." },
  { stage: 4, title: "Development", work: "Set up the repo, a branch and commit workflow, implement vertical slices, review changes, document setup.", evidence: "Git history, working increments, README, code and review evidence." },
  { stage: 5, title: "Verification", work: "Test behaviour and quality, reproduce and fix defects, review security and performance proportionately.", evidence: "Test plan, automated test results, defect log, quality checklist." },
  { stage: 6, title: "Release", work: "Configure the production environment, secrets, migrations, domain and TLS, CI/CD and a rollback approach as appropriate.", evidence: "Deployed URL or release artefact, deployment notes, release record." },
  { stage: 7, title: "Operations", work: "Observe health, inspect logs, back up data, respond to an issue, and maintain the release.", evidence: "Monitoring or log evidence, backup and recovery note, incident or maintenance record." },
  { stage: 8, title: "Evaluation", work: "Demonstrate the product, explain trade-offs, respond to a change or debug prompt, and plan improvements.", evidence: "Demo, technical walkthrough, reflection, next-iteration backlog." },
] as const;

// Pilot lesson "Tables, rows and keys": verbatim excerpts
export const PILOT = {
  course: "Relational foundations",
  lesson: "Tables, rows and keys",
  definitionTitle: "Primary key",
  definition: "A column (or set of columns) whose value identifies exactly one row. PostgreSQL enforces two guarantees: values are <strong>unique</strong>, and values are <strong>never NULL</strong>.",
  margin: "Email addresses change. If the key changes, every row that refers to it has to change too.",
  question: {
    promptHtml: "In PostgreSQL, a column has a UNIQUE constraint but no NOT NULL. How many rows with a NULL in that column can you insert?",
    sectionLabel: "Natural and surrogate keys",
    sectionRef: "natural-and-surrogate-keys",
    options: [
      { id: "a", labelHtml: "Only one", why: "That would treat two unknowns as equal, which UNIQUE does not do by default." },
      { id: "b", labelHtml: "None, NULL is always rejected", why: "NULL is rejected only when NOT NULL is declared, or in a primary key." },
      { id: "c", labelHtml: "Any number, because NULLs are not considered equal to each other", correct: true },
    ],
    hintHtml: "In SQL, is one unknown value equal to another unknown value?",
    explanationHtml: "By default UNIQUE does not treat NULLs as duplicates, so many NULLs are allowed. A primary key adds NOT NULL, which is the practical difference.",
  },
} as const;

// docs 11 §1/§3: what makes the Academy different, with no claim beyond what exists today
export const DIFFERENTIATORS = [
  { title: "A study system", body: "Plan, pick a method and try it for three sessions, focus with a timer, quiz, journal, then spaced review of what you missed." },
  { title: "Production depth", body: "Each path covers data integrity, testing, failure handling, security basics and operations, not only syntax." },
  { title: "A proof portfolio", body: "Ship a capstone for a client-style (fictional) brief. If you choose, share the work and reviewed results on a page only you can switch on or off." },
  { title: "AI-literate", body: "A lesson on asking precise questions and verifying AI output, and an AI-use disclosure in the capstone." },
  { title: "Phone-first reading", body: "Lessons, quizzes and the journal work on a phone, drafts survive a bad connection, and a laptop is needed for setup and the capstone." },
  { title: "Free during the pilot", body: "There is nothing to pay. We never ask for payment details." },
] as const;
