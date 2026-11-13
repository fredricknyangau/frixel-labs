/**
 * Posting the company contact form to the API (ADR-0023). Pure logic with an injectable fetch, so it is unit tested
 * without a browser. The request goes to the same-origin /api/v1 rewrite and carries the CSRF header (ADR-0015).
 */
export const STAGE_SLUGS: Record<string, string> = {
  "Just exploring an idea": "exploring",
  "Planning or designing": "planning",
  "Building it now": "building",
  "Running in production": "production",
  "Not sure": "not_sure",
};

export interface LeadFields {
  name: string;
  email: string;
  organisation: string;
  building: string;
  /** The stage label shown in the form. */
  stage: string;
  need: string;
  /** The ?engagement= slug. */
  context: string;
  honeypot: string;
}

export type SubmitOutcome = { kind: "sent" } | { kind: "rate_limited" } | { kind: "invalid" } | { kind: "unavailable" };

export const SUCCESS_MESSAGE = "Thanks, we got your message. We've emailed you a confirmation and will reply within 2 working days.";
export const RATE_LIMIT_MESSAGE = "Too many messages from your network. Try again in an hour, or email us directly.";
export const UNAVAILABLE_MESSAGE = "We could not send your message just now. Please try again, or email us directly.";
export const INVALID_MESSAGE = "Some answers need fixing. Check your email address and keep each answer within 2,000 characters.";

export function leadPayload(f: LeadFields) {
  return {
    name: f.name.trim(),
    email: f.email.trim(),
    ...(f.organisation.trim() ? { organisation: f.organisation.trim() } : {}),
    building: f.building.trim(),
    stage: STAGE_SLUGS[f.stage] ?? "not_sure",
    need: f.need.trim(),
    ...(f.context && f.context !== "general" ? { context: f.context } : {}),
    consent: true,
    website: f.honeypot,
  };
}

export async function submitLead(fields: LeadFields, fetchFn: typeof fetch = fetch): Promise<SubmitOutcome> {
  try {
    const res = await fetchFn("/api/v1/site/leads", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json", "X-Frixel-Request": "1" },
      body: JSON.stringify(leadPayload(fields)),
    });
    if (res.status === 202) return { kind: "sent" };
    if (res.status === 429) return { kind: "rate_limited" };
    if (res.status === 400) return { kind: "invalid" };
    return { kind: "unavailable" };
  } catch {
    return { kind: "unavailable" };
  }
}
