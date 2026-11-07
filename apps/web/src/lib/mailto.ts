import { contactEmail } from "@/config/contact";

export interface MailtoTemplate {
  subject: string;
  /** Opening line of the message body. */
  intro?: string;
  /** Prompts the sender answers; each is followed by blank lines to write in. */
  questions?: readonly string[];
  /** Already-answered fields, written as "Label: value" (multi-line values go on their own lines). */
  fields?: readonly (readonly [label: string, value: string])[];
}

/**
 * The only place a mailto: URL is built. Subject and body are URL-encoded and the recipient
 * comes from config/contact.ts. No hard-coded mailto strings elsewhere.
 */
export function buildMailto({ subject, intro, questions = [], fields = [] }: MailtoTemplate): string {
  const lines: string[] = [];
  if (intro) lines.push(intro, "");
  for (const [label, value] of fields) {
    lines.push(value.includes("\n") ? `${label}:\n${value}` : `${label}: ${value}`, "");
  }
  for (const q of questions) lines.push(q, "", "");
  const body = lines.join("\n").trimEnd();
  return `mailto:${contactEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
