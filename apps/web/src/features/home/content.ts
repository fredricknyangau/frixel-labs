/**
 * Homepage copy. Source of truth is /docs (00-company/*, 04-product/academy/*).
 * Rule: if a fact is not in the docs it does not go here. Nothing may claim a customer,
 * metric, location, partner, integration or product that the docs do not establish, and
 * future directions (SaaS, AI products, developer tools, infrastructure products) are
 * never shown as current (blueprint §15).
 * Nav, footer, metadata and the CTA target live in config/site.ts, not here.
 */

export const hero = {
  // Blueprint §2 (positioning) and §3 (mission).
  badge: "Engineering · Consulting · Academy",
  lines: [{ text: "Build exceptional software." }, { text: "Develop exceptional engineers.", serif: true }],
  body:
    "Frixel Labs is an engineering company. We build software for real problems, provide technical consulting, and develop engineers through practical technical education. What we learn in one informs the others.",
  // Primary CTA: architecture review. Architecture reviews are the first service listed under
  // "Current Offering: Technical Consulting" (product-strategy §5) and need the least up-front
  // scoping. The secondary CTA is the general consultation request.
  primary: { label: "Request an architecture review" },
  // Engineering philosophy §13, §14, §4.
  chips: ["decisions recorded as ADRs", "testing is part of development", "documentation is engineering"],
} as const;

export const pillars = {
  index: "01",
  label: "What we do",
  title: "Three disciplines,",
  serif: "one engineering standard.",
  body: "Software engineering, technical consulting and developer education are held to the same standards, and each strengthens the others.",
  items: [
    {
      index: "01",
      title: "Software Engineering",
      // Blueprint §3.1, §7.1.
      body: "Custom software for customers and for internal use: backend engineering, APIs, web applications, AI-enabled solutions and cloud infrastructure, integrations and automation.",
      tags: ["Custom software", "Backend & APIs", "Web applications", "AI-enabled solutions", "Cloud infrastructure", "Integrations", "Automation"],
      status: null,
    },
    {
      index: "02",
      title: "Technical Consulting",
      // Blueprint §7.2.
      body: "Engineering expertise for organizations that need technical capability without building an entire engineering organization internally.",
      tags: ["Software architecture", "Technical audits", "System modernization", "API design", "Performance", "Security", "AI implementation", "Advisory"],
      status: null,
    },
    {
      index: "03",
      title: "Frixel Academy",
      // Blueprint §7.3; Academy README (proposed specification) and §16 priority 4 (being built).
      body: "Developer education through practical, production-oriented learning, held to the engineering standards we work to. Learning paths and scope are proposed and not yet published.",
      tags: ["Learning paths", "Practical projects", "Capstone"],
      status: "In development",
    },
  ],
} as const;

/** The company loop: blueprint §4, with the relationships in §8 and §14. */
export const loop = {
  index: "02",
  label: "How Frixel works",
  title: "Building and teaching",
  serif: "feed each other.",
  body: "Frixel exists at the intersection of building software and developing engineers. Each makes the other stronger.",
  steps: [
    {
      step: "01",
      title: "Build software",
      body: "Practical, production-oriented software for real business and technical problems.",
    },
    {
      step: "02",
      title: "Solve real problems",
      body: "Real customer work creates practical knowledge and reusable patterns.",
    },
    {
      step: "03",
      title: "Gain engineering experience",
      body: "Every project can leave more behind than the delivery itself: knowledge, reusable software and engineering capability.",
    },
    {
      step: "04",
      title: "Share knowledge",
      body: "What we learn is documented, so it becomes organizational knowledge and educational material.",
    },
    {
      step: "05",
      title: "Develop engineers",
      body: "Engineering practices become learning material, and developing engineers grows future capability.",
    },
    {
      step: "06",
      title: "Build better software",
      body: "Stronger engineers build better software, and the cycle continues.",
    },
  ],
} as const;

/** Engineering philosophy: docs/00-company/engineering-philosophy.md. */
export const engineering = {
  index: "04",
  label: "Engineering practices",
  title: "Simple systems. Clear boundaries.",
  serif: "Strong engineering.",
  body: "Our philosophy is to build software that is reliable, understandable, secure, maintainable, and capable of evolving with the problem it solves.",
  illustrative: "Illustrative",
  cards: {
    simplicity: {
      label: "Simplicity & maintainability",
      title: "The simplest architecture that responsibly solves the problem",
      body: "Modular systems with explicit boundaries and proven technology. Complexity is introduced when a real requirement justifies it.",
    },
    security: {
      label: "Security by design",
      title: "Considered from the first requirement",
      body: "Authentication, authorization, input validation and secrets management are designed in, not postponed until deployment.",
    },
    reliability: {
      label: "Reliability",
      title: "Designed for the unhappy path",
      body: "Failures, timeouts, retries and partial failures are considered up front, so systems fail in predictable and recoverable ways.",
    },
    testing: {
      label: "Testing",
      title: "Testing is part of development",
      body: "Testability is considered during design. The aim is appropriate confidence in behavior, not the highest test count.",
    },
    documentation: {
      label: "Documentation",
      title: "Documentation is engineering work",
      body: "Architecture and significant decisions are recorded as ADRs, alongside the software and through the same review process.",
    },
    observability: {
      label: "Observability",
      title: "Production should explain itself",
      body: "Structured logs, metrics, traces and health checks help answer what happened, why, and what to do next.",
    },
  },
} as const;

export const academy = {
  index: "07",
  label: "Frixel Academy",
  // Academy product brief: "Learn how to think, build, debug, and engineer."
  lines: [{ text: "Learn how to think," }, { text: "build, debug, and engineer.", serif: true }],
  body: "A practical engineering learning environment for self-taught and early-career developers. Frixel Academy is in development, and everything below is proposed.",
  status: "In development",
  pathsLabel: "Proposed learning paths",
  paths: [
    {
      name: "PostgreSQL Foundations for Backend Engineers",
      detail: "Relational modelling, SQL, constraints, transactions, indexes, query plans",
      state: "Proposed pilot",
    },
    { name: "Backend Engineering Foundations", detail: "", state: "Proposed" },
    { name: "Production FastAPI Engineering", detail: "", state: "Proposed" },
  ],
  note: "Paths are not yet published. Planned: every complete path ends in a capstone project you ship and explain.",
  // docs/04-product/academy/01-curriculum-and-roadmaps.md ("proposed pilot… Validate demand,
  // learner prerequisites, and authoring capacity before publishing it").
  interest: {
    title: "Register interest in the PostgreSQL pilot",
    body: "The pilot is a proposal, not a published course. Registering interest helps us validate demand before anything is built or published. It is not an enrolment.",
    cta: "Request access to the PostgreSQL pilot",
    explore: "Explore Frixel Academy",
  },
} as const;

export const cta = {
  lines: [{ text: "Have a problem that" }, { text: "needs real engineering?", serif: true }],
  body: "Tell us what you are trying to build, fix or decide.",
  // Steps from the engagements' "What happens next" (see `engagements`), no timings promised.
  next: "What happens next: you send a short note, we work to understand the problem, and we propose an approach.",
} as const;

/**
 * Example data for the illustrative delivery workflow graphic. Workflow stages follow
 * engineering-philosophy §3.1, §14 and §20 and blueprint §4; nothing here is live data.
 */
export const hud = {
  title: "delivery.workflow",
  status: "example data",
  summary: "5 stages / 1 branch",
  traceLabel: "Delivery events",
  nodes: {
    problem: { n: "01", title: "Problem", sub: "understood first" },
    architecture: { n: "02", title: "Architecture", sub: "decision as ADR" },
    build: { n: "03", title: "Build", sub: "implemented, reviewed" },
    verify: { n: "04", title: "Verify", sub: "tests and checks" },
    ship: { n: "05", title: "Ship", sub: "deployed, observed" },
    teach: { n: "branch", title: "Document & teach", sub: "to Academy" },
  },
  templates: [
    { event: "problem.defined", stage: "01 problem" },
    { event: "adr.recorded", stage: "02 architecture" },
    { event: "review.completed", stage: "03 build" },
    { event: "tests.passed", stage: "04 verify" },
    { event: "release.deployed", stage: "05 ship" },
    { event: "lesson.drafted", stage: "branch · academy" },
  ],
} as const;

/**
 * Named engagements. Sources: blueprint §7.1/§7.2; product-strategy §5 ("Current Offering:
 * Technical Consulting", engagements "scoped around customer outcomes"); core-values §6/§8
 * (honest recommendations, trade-offs, realistic expectations); engineering-philosophy §14
 * (significant decisions recorded as ADRs); roadmap Phase 2 (client discovery, technical
 * proposals). No prices, durations or response times: none are in the docs.
 */
export const engagementsSection = {
  index: "08",
  label: "Ways to work with us",
  title: "Three ways to start,",
  serif: "each with a clear first step.",
  body: "Choose the engagement closest to your situation. Each one opens with a short message, and the contact form is set up for it.",
  forLabel: "Who it's for",
  coversLabel: "What it covers",
  getLabel: "What you get",
  nextLabel: "What happens next",
  note: "Prices and timelines are not published on this site. They are agreed per engagement.",
} as const;

export const engagements = [
  {
    id: "architecture-review",
    title: "Architecture review",
    cta: "Request an architecture review",
    for: "Organizations that need technical capability without building an entire engineering organization internally, and want an independent view of a system or a design.",
    covers: ["System architecture", "Architecture reviews", "Scalability assessments", "Modernization planning", "Technical due diligence"],
    gets: [
      "Honest technical recommendations, with the trade-offs explained",
      "Significant decisions recorded as architecture decision records (ADRs)",
    ],
    next: [
      { title: "You send a short note", body: "What you are building, the current stage, and what you need." },
      { title: "We work to understand the problem", body: "Your actual objective comes before any proposal." },
      { title: "We propose how to review it", body: "A scoped approach, built around the outcome you need." },
    ],
    href: "/contact?engagement=architecture-review",
  },
  {
    id: "technical-audit",
    title: "Technical audit",
    cta: "Request a technical audit",
    for: "Organizations running software that is slow, fragile, hard to change or hard to trust, and that want to know where it stands.",
    covers: ["Technical audits", "Application security reviews", "Performance engineering", "Reliability and observability", "Security improvement planning"],
    gets: [
      "Written findings and recommendations you can act on",
      "Honest communication of risks and uncertainty",
    ],
    next: [
      { title: "You send a short note", body: "What the system does, how it is behaving, and what you need to know." },
      { title: "We work to understand the problem", body: "We clarify the objective and what the audit should answer." },
      { title: "We propose how to audit it", body: "A scoped approach, built around the outcome you need." },
    ],
    href: "/contact?engagement=technical-audit",
  },
  {
    id: "build",
    title: "Build engagement",
    cta: "Discuss a build engagement",
    for: "Organizations that need custom software built to production standards, for customers or for internal use.",
    covers: ["Custom software", "Backend engineering and APIs", "Web applications", "AI-enabled solutions", "Cloud infrastructure", "Integrations and automation"],
    gets: [
      "Software built to Frixel's engineering standards: tested, observable and documented",
      "Significant decisions recorded as ADRs",
    ],
    next: [
      { title: "You send a short note", body: "What you are building, the current stage, and what you need." },
      { title: "We work to understand the problem", body: "We understand the problem before proposing a solution." },
      { title: "We propose an approach", body: "A technical proposal that states the trade-offs and sets realistic expectations." },
    ],
    href: "/contact?engagement=build",
  },
] as const;

/**
 * "Decisions, on the record". Each entry follows problem -> why the obvious approach fails ->
 * decision, in the ADR's own words (docs/02-adr/NNNN-*.md "Context" and "Alternatives Considered";
 * the decision line is the ADR README's "Current Decision Index"). Status is each ADR's own.
 * Approved for public display by Fred, 2026-11-06 (docs/10-business/reference-work.md).
 */
export const decisions = {
  index: "05",
  label: "Decisions, on the record",
  title: "Why we build",
  serif: "the way we do.",
  body: "Significant architectural decisions are recorded as ADRs: the context, the alternatives, the trade-offs, and what would make us reconsider. Here is how a few of them read.",
  statusLabel: "Status",
  problemLabel: "The problem",
  failsLabel: "Why the obvious approach fails",
  decisionLabel: "The decision",
  homeCount: 3,
  moreLabel: "See all ten decisions",
  items: [
    {
      number: "0001",
      title: "Monorepo",
      status: "Accepted",
      problem: "The repository needs to support multiple applications, shared packages, infrastructure definitions, development tooling, tests, and documentation without creating unnecessary repository boundaries.",
      fails: "Separate repositories would create additional boundaries between applications, shared packages, infrastructure, tooling, and documentation.",
      decision: "Use a monorepo with explicit application and package boundaries.",
    },
    {
      number: "0002",
      title: "Modular Monolith",
      status: "Accepted",
      problem: "The platform needs to support multiple business domains without prematurely introducing the operational and architectural complexity of a distributed system.",
      fails: "Microservices from the beginning would introduce distributed-system complexity before Frixel Labs has demonstrated a requirement for it.",
      decision: "Build the backend as a modular monolith before considering service decomposition.",
    },
    {
      number: "0003",
      title: "Frontend Application Strategy",
      status: "Accepted",
      problem: "The frontend needs to support different user experiences without prematurely creating multiple independently deployed web applications.",
      fails: "Multiple Next.js applications from the beginning would increase deployment complexity, configuration overhead, dependency management, and authentication coordination.",
      decision: "Begin with one primary Next.js web application.",
    },
    {
      number: "0004",
      title: "Backend Architecture",
      status: "Accepted",
      problem: "The backend must provide strong domain boundaries while remaining simple to develop, deploy, test, and operate.",
      fails: "A purely technical layering of controllers, services, repositories and models does not provide sufficient domain ownership by itself.",
      decision: "Use FastAPI and Python for the primary backend API.",
    },
    {
      number: "0005",
      title: "PostgreSQL as System of Record",
      status: "Accepted",
      problem: "The data architecture must provide strong transactional guarantees, referential and data integrity, and reliable concurrency behavior.",
      fails: "A database per module would introduce additional connection management, backup and recovery boundaries, migration processes, and operational complexity.",
      decision: "Use PostgreSQL as the authoritative transactional system of record.",
    },
    {
      number: "0006",
      title: "Authentication and Authorization Model",
      status: "Accepted",
      problem: "As the platform grows, different users may have different organizational relationships and permissions.",
      fails: "Frontend controls improve user experience but cannot provide a security boundary: a malicious or modified client can bypass UI restrictions and call backend APIs directly.",
      decision: "Keep identity verification and authorization server-side and distinct.",
    },
    {
      number: "0007",
      title: "API Versioning",
      status: "Accepted",
      problem: "API contracts will change, and the backend needs to evolve without unnecessarily breaking existing clients.",
      fails: "Without an explicit version boundary, breaking changes would be more difficult to manage as additional clients are introduced.",
      decision: "Use URL-based API versions as compatibility boundaries.",
    },
    {
      number: "0008",
      title: "Event Architecture",
      status: "Accepted",
      problem: "Different parts of the platform may eventually need to react to significant business events.",
      fails: "A message broker and distributed event processing from the beginning would increase operational complexity, deployment requirements, debugging difficulty, and failure modes.",
      decision: "Start with in-process events and defer distributed event infrastructure.",
    },
    {
      number: "0009",
      title: "Service Extraction Criteria",
      status: "Accepted",
      problem: "Individual modules may develop requirements that differ materially from the rest of the system.",
      fails: "A large codebase, many database tables, a developer's preference for microservices, or an expectation of growth are explicitly insufficient on their own to justify extraction.",
      decision: "Extract a service only when measurable independence requirements justify it.",
    },
    {
      number: "0010",
      title: "Infrastructure Strategy",
      status: "Accepted",
      problem: "The platform needs operational simplicity, reproducibility, security, observability and predictable cost, without creating infrastructure complexity merely because it is fashionable.",
      fails: "Kubernetes provides substantial capabilities but introduces significant operational complexity the current platform does not require. Simpler container hosting is more appropriate initially.",
      decision: "Prefer managed, reproducible infrastructure when it reduces operational burden.",
    },
  ],
} as const;

/**
 * Systems we've built. Wording from docs/10-business/reference-work.md only (the portfolio's
 * exact status badges). Frixel Connect is pre-deployment and not a product; KukuFiti is live and
 * not client work.
 */
export const systems = {
  index: "06",
  label: "Systems we've built",
  title: "Proof of work,",
  serif: "stated plainly.",
  body: "Two systems built by Frixel's founder. They are Frixel engineering work, not client work, and neither is a product Frixel sells.",
  readLabel: "Read the case study",
  items: [
    {
      slug: "frixel-connect",
      name: "Frixel Connect",
      status: "Pre-deployment · Sandbox/Test-Verified",
      statusTone: "neutral",
      tagline: "Multi-tenant backend platform connecting ISP billing, M-Pesa payments, and MikroTik network automation.",
      facts: [
        "Verified against the Safaricom Daraja API sandbox and MikroTik Cloud Hosted Router test instances",
        "Idempotent payment intake enforced by a database constraint",
        "Provisioning decoupled from payment acknowledgment by background workers",
      ],
    },
    {
      slug: "kukufiti",
      name: "KukuFiti",
      status: "● Live",
      statusTone: "accent",
      tagline: "FastAPI backend and analytics system for poultry operations - enforcing business rules and flock tracking in PostgreSQL.",
      facts: [
        "Backend REST API deployed on Render with public OpenAPI documentation",
        "PostgreSQL CHECK constraints reject invalid biological and financial states",
        "Raw SQL analytics using Common Table Expressions and window functions",
      ],
    },
  ],
} as const;

/**
 * Problems we help solve: symptom -> fix. Grounded in docs/00-company/engineering-philosophy.md
 * (section noted beside each) and the ADRs. Each links to the closest engagement.
 */
export const problems = {
  index: "03",
  label: "Problems we help solve",
  title: "Recognise the symptom,",
  serif: "fix the cause.",
  body: "The same few problems come up again and again. Each one has a cause that engineering practice can address.",
  symptomLabel: "The symptom",
  fixLabel: "How we help",
  items: [
    {
      // engineering-philosophy §5 (Design for Change), §13 (Testing Is Part of Development).
      label: "Change",
      title: "A system nobody can change safely",
      symptom: "Every change risks breaking something unrelated, and nobody is sure what depends on what.",
      fix: "Explicit boundaries, stable interfaces and tests for the behavior that matters, so change stays local.",
      engagement: "architecture-review",
    },
    {
      // engineering-philosophy §12 (Observability by Default).
      label: "Operations",
      title: "Production failures nobody can explain",
      symptom: "Something broke in production, and nothing on record says what happened, why, or who was affected.",
      fix: "Structured logs, metrics, traces and health checks, so what happened, why, and what to do next have answers.",
      engagement: "technical-audit",
    },
    {
      // engineering-philosophy §11 (Reliability Is a Feature).
      label: "Reliability",
      title: "Duplicated side effects on retries",
      symptom: "A timeout and a retry produce a second charge, a second message or a second record.",
      fix: "Failures, timeouts and retries designed up front, with documented retry and recovery behavior.",
      engagement: "build",
    },
    {
      // engineering-philosophy §14 (Documentation Is Engineering Work); docs/02-adr/README.md.
      label: "Knowledge",
      title: "Decisions nobody remembers making",
      symptom: "Nobody can say why the system looks the way it does, so every new engineer re-argues it.",
      fix: "Significant decisions recorded as ADRs: context, alternatives, trade-offs and what would make us reconsider.",
      engagement: "architecture-review",
    },
    {
      // engineering-philosophy §4 (Simplicity Over Complexity), §7; ADR-0009.
      label: "Complexity",
      title: "Complexity that arrived before the problem",
      symptom: "Distributed infrastructure was adopted before any requirement needed it, and now it has to be operated.",
      fix: "The simplest architecture that responsibly solves the problem, with services extracted only on measured evidence.",
      engagement: "architecture-review",
    },
    {
      // engineering-philosophy §10 (Security by Design); ADR-0006.
      label: "Security",
      title: "Security left until deployment",
      symptom: "Authentication, authorization and secrets management are bolted on at the end.",
      fix: "Security considered from requirements through operations, with authorization enforced on the server.",
      engagement: "technical-audit",
    },
  ],
} as const;

export const writing = {
  index: "09",
  label: "Writing",
  title: "Published by",
  serif: "the founder.",
  body: "Two articles by Fredrick Nyang'au on the modular monolith pattern.",
  readLabel: "Read the article",
  // docs/10-business/reference-work.md ("Published writing"): titles, dates and URLs.
  items: [
    {
      title: "Modular Monolith Backend Systems",
      description: "How Fredrick structures FastAPI projects into domain modules with a shared database, clean internal boundaries, and numbered migrations - without prematurely reaching for microservices.",
      source: "dev.to",
      date: "2026-05-12",
      url: "https://dev.to/fredricknyangau/modular-monolith-backend-systems-479l",
    },
    {
      title: "Modular Monolith System Architecture Paradigm",
      description: "Cross-posted on CoderLegion. Covers the same core pattern of domain-bounded modules, a shared PostgreSQL database, and numbered migrations, with additional discussion on when a modular monolith is the right call versus microservices.",
      source: "CoderLegion",
      date: "2026-05-12",
      url: "https://coderlegion.com/20040/modular-monolith-system-architecture-paradigm",
    },
  ],
} as const;

/** Founder. Facts only from docs/10-business/reference-work.md. */
export const founder = {
  name: "Fredrick Nyang'au",
  role: "Founder",
  homeLine: "Frixel Labs was founded by Fredrick Nyang'au, who built the systems above and wrote the articles below.",
  bio: [
    "Founder of Frixel Labs.",
    "Founded the Backend Software Engineers 2026 community in January 2026, a structured backend engineering study community.",
    "Bachelor of Science in Information Technology, Kabarak University (September 2021 to December 2025).",
    "Builder of KukuFiti and Frixel Connect, and author of two published articles on the modular monolith.",
  ],
  portfolio: { label: "Fredrick's portfolio", href: "https://fredricknyangau.vercel.app" },
} as const;

/** FAQ. Every answer cites its source doc in a comment beside it. */
export const faq = {
  index: "10",
  label: "Questions",
  title: "Straight answers,",
  serif: "kept short.",
  items: [
    {
      // Source: docs/00-company/product-strategy.md §10 (Customer Segments).
      q: "Who does Frixel work with?",
      a: "Two audiences. Organizations may engage Frixel for software development, engineering consulting, architecture, cloud infrastructure, AI solutions, technical audits and modernization. Developers interact with Frixel through the Academy and technical content.",
    },
    {
      // Sources: docs/00-company/product-strategy.md §5 (engagements scoped around customer
      // outcomes); docs/00-company/core-values.md §6, §8 (trade-offs, realistic expectations).
      q: "What does an engagement look like?",
      a: "It starts with understanding the problem before proposing solutions. Engagements are scoped around customer outcomes rather than technology for its own sake, and we communicate trade-offs and set realistic expectations. Prices and timelines are not published on this site.",
    },
    {
      // Sources: docs/04-product/academy/README.md (status, learning loop, capstone);
      // docs/04-product/academy/01-curriculum-and-roadmaps.md (hierarchy, proposed pilot).
      q: "How will the Academy work?",
      a: "Frixel Academy is in development and its design is a proposal, not a published product. The proposed model is a practical engineering learning environment for self-taught and early-career developers: learning paths made of courses, modules and lessons, with assessments and feedback, and a capstone project you ship and explain. The first proposed pilot is PostgreSQL Foundations for Backend Engineers, to be validated before it is published.",
    },
    {
      // Sources: docs/00-company/blueprint.md §6 (Strategic Position), §15 (Current vs Future).
      q: "What is current, and what is future?",
      a: "Current: software engineering, technical consulting and the Academy. Open source, technical content and community are an emerging, near-term direction. SaaS, AI products, developer tools and infrastructure products are future directions, not current offerings.",
    },
    {
      // Source: docs/10-business/reference-work.md (approved 2026-11-06).
      q: "What are the case studies?",
      a: "Two systems built by Frixel's founder and shown as proof of work. Frixel Connect is pre-deployment, verified against the Daraja sandbox and a RouterOS test environment. KukuFiti is live on Render. They are Frixel engineering work, not client work, and Frixel Connect is not a product offered for sale.",
    },
    {
      // Sources: docs/00-company/engineering-philosophy.md §4, §10, §12, §13, §14.
      q: "How does Frixel approach engineering?",
      a: "We use the simplest architecture that can responsibly solve the problem. Security, testing, observability and documentation are part of the work from the start, and significant decisions are recorded as ADRs.",
    },
  ],
} as const;
