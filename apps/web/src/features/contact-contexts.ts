/** Context for /contact?engagement=<slug>. Unknown or missing values fall back to "general". */
export type EngagementSlug = "architecture-review" | "technical-audit" | "build" | "academy" | "general";

export interface ContactContext {
  slug: EngagementSlug;
  /** Short label used for the chip that switches to this context. */
  chip: string;
  badge: string;
  /** Used in the email subject: "[Frixel] <topic>". */
  topic: string;
  heading: string;
  intro: string;
  placeholder: string;
}

export const CONTACT_CONTEXTS: Record<EngagementSlug, ContactContext> = {
  "architecture-review": {
    slug: "architecture-review",
    chip: "Architecture review",
    badge: "Architecture review",
    topic: "Architecture review",
    heading: "Request an architecture review",
    intro: "Tell us about the system or design you want reviewed and what decision it needs to support.",
    placeholder:
      "Example: We are planning to restructure our backend and want an independent review of the approach before we commit to it.",
  },
  "technical-audit": {
    slug: "technical-audit",
    chip: "Technical audit",
    badge: "Technical audit",
    topic: "Technical audit",
    heading: "Request a technical audit",
    intro: "Tell us what the system does, how it is behaving, and what you need to know.",
    placeholder:
      "Example: Our system is slow in places and fails in ways we cannot explain, and we want to understand where the risks are.",
  },
  build: {
    slug: "build",
    chip: "Build engagement",
    badge: "Build engagement",
    topic: "Build engagement",
    heading: "Discuss a build engagement",
    intro: "Tell us what you need built and where it stands today.",
    placeholder:
      "Example: We need a custom internal system with an API and a web interface, and want to talk through scope and approach.",
  },
  academy: {
    slug: "academy",
    chip: "Academy pilot",
    badge: "Frixel Academy · Proposed pilot",
    topic: "Academy: Prompt Engineering pilot interest",
    heading: "Register interest in the Prompt Engineering pilot",
    intro:
      "The Prompt Engineering: From Prompt to Production pilot is invite-only and its lessons are drafts under review. Registering interest is not an enrolment, and we do not promise a place or a date.",
    placeholder:
      "Example: I am a developer who wants to add an AI feature to my work and prove that it behaves, and I would join a pilot.",
  },
  general: {
    slug: "general",
    chip: "General",
    badge: "General enquiry",
    topic: "General enquiry",
    heading: "Request a consultation",
    intro: "Tell us what you are working on and what you need. We will take it from there.",
    placeholder: "Example: We have a system that is hard to change and want to talk through the options.",
  },
};

export const CONTEXT_ORDER: EngagementSlug[] = ["architecture-review", "technical-audit", "build", "academy", "general"];

export function resolveContext(value: string | string[] | undefined): ContactContext {
  const v = Array.isArray(value) ? value[0] : value;
  return v && Object.prototype.hasOwnProperty.call(CONTACT_CONTEXTS, v) ? CONTACT_CONTEXTS[v as EngagementSlug] : CONTACT_CONTEXTS.general;
}
