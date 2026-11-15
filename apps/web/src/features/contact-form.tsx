"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Glass } from "@/components/ui/glass";
import { buildMailto } from "@/lib/mailto";
import type { ContactContext } from "./contact-contexts";
import { INVALID_MESSAGE, RATE_LIMIT_MESSAGE, submitLead, SUCCESS_MESSAGE, UNAVAILABLE_MESSAGE } from "./contact-submit";

const STAGES = ["Just exploring an idea", "Planning or designing", "Building it now", "Running in production", "Not sure"] as const;

type FieldName = "name" | "email" | "organisation" | "building" | "stage" | "need" | "consent";
type Errors = Partial<Record<FieldName, string>>;

const MESSAGES: Record<FieldName, { missing: string; invalid?: string }> = {
  name: { missing: "Enter your name." },
  email: { missing: "Enter your email address.", invalid: "Enter a valid email address, like name@example.com." },
  organisation: { missing: "" },
  building: { missing: "Tell us what you are building.", invalid: "Add a little more detail (at least 10 characters)." },
  stage: { missing: "Choose the current stage." },
  need: { missing: "Tell us what you need.", invalid: "Add a little more detail (at least 10 characters)." },
  consent: { missing: "Tick the box so we can store your message and email you." },
};

const fieldBase =
  "mt-2 block w-full rounded-lg border bg-white/[0.03] px-4 text-base text-text-primary placeholder:text-text-secondary/70 transition-colors focus-visible:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent aria-[invalid=true]:border-danger";

function Field({ fid, label, hint, optional, error, children }: { fid: string; label: string; hint?: string; optional?: boolean; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label htmlFor={fid} className="block text-base font-medium text-text-primary">
        {label}
        {optional && <span className="ml-2 font-normal text-text-secondary">(optional)</span>}
      </label>
      {hint && (
        <p id={`${fid}-hint`} className="mt-1 text-sm text-text-secondary">
          {hint}
        </p>
      )}
      {children}
      {error && (
        <p id={`${fid}-error`} className="mt-2 text-sm text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * Contact form. Native constraint validation (required, type=email, minlength) drives an
 * accessible error summary and per-field aria-invalid. A valid submit posts to the API (ADR-0023), which stores the
 * enquiry, emails a confirmation and alerts the team. If the API cannot be reached the visitor gets a plain
 * "email us directly" link built by the single mailto helper, so no enquiry is lost.
 */
export interface FormVariant {
  /** Where the "privacy notice" link points (the Academy has its own notice). */
  privacyHref?: string;
  /** Extra "Label: value" lines added to the email (for example a preselected course). */
  extraFields?: readonly (readonly [string, string])[];
  buildingLabel?: string;
  buildingHint?: string;
  stageLabel?: string;
  stages?: readonly string[];
  needLabel?: string;
}

export function ContactForm({ context, variant = {} }: { context: ContactContext; variant?: FormVariant }) {
  const stages = variant.stages ?? STAGES;
  const uid = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const summaryRef = useRef<HTMLDivElement>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [state, setState] = useState<"idle" | "sending" | "sent" | "failed">("idle");
  const [failure, setFailure] = useState("");
  const [fallbackHref, setFallbackHref] = useState("");
  const id = (f: FieldName) => `${uid}-${f}`;

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const next: Errors = {};
    (Object.keys(MESSAGES) as FieldName[]).forEach((f) => {
      const el = form.elements.namedItem(f) as HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement | null;
      if (el && !el.validity.valid) {
        next[f] = el.validity.valueMissing ? MESSAGES[f].missing : (MESSAGES[f].invalid ?? MESSAGES[f].missing);
      }
    });
    setErrors(next);
    setFailure("");
    if (Object.keys(next).length) {
      // Move focus to the summary so assistive technology announces the problems.
      requestAnimationFrame(() => summaryRef.current?.focus());
      return;
    }
    const data = new FormData(form);
    const v = (k: FieldName) => String(data.get(k) ?? "").trim();
    const href = buildMailto({
      subject: `[Frixel] ${context.topic}`,
      fields: [
        ["Name", v("name")],
        ["Email", v("email")],
        ...(v("organisation") ? ([["Organisation", v("organisation")]] as const) : []),
        ["Topic", context.topic],
        ...(variant.extraFields ?? []),
        [variant.buildingLabel ?? "What I am building", v("building")],
        [variant.stageLabel ?? "Current stage", v("stage")],
        [variant.needLabel ?? "What I need", v("need")],
      ],
    });
    setFallbackHref(href);
    setState("sending");
    const outcome = await submitLead({ name: v("name"), email: v("email"), organisation: v("organisation"), building: v("building"), stage: v("stage"), need: v("need"), context: context.slug, honeypot: String(data.get("website") ?? "") });
    if (outcome.kind === "sent") {
      setState("sent");
      formRef.current?.reset();
      return;
    }
    setState("failed");
    setFailure(outcome.kind === "rate_limited" ? RATE_LIMIT_MESSAGE : outcome.kind === "invalid" ? INVALID_MESSAGE : UNAVAILABLE_MESSAGE);
  }

  const errorList = (Object.keys(errors) as FieldName[]).filter((f) => errors[f]);

  const describe = (n: FieldName, hint = false) => [hint ? `${id(n)}-hint` : "", errors[n] ? `${id(n)}-error` : ""].filter(Boolean).join(" ") || undefined;

  return (
    <Glass className="p-5 sm:p-8">
      <form method="post" ref={formRef} onSubmit={onSubmit} noValidate aria-label={context.heading} className="relative space-y-6">
        {errorList.length > 0 && (
          <div ref={summaryRef} role="alert" tabIndex={-1} className="rounded-lg border border-danger/60 bg-danger/[0.06] p-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-danger">
            <p className="font-medium text-text-primary">
              {errorList.length === 1 ? "There is 1 problem with your message" : `There are ${errorList.length} problems with your message`}
            </p>
            <ul className="mt-2 space-y-1">
              {errorList.map((f) => (
                <li key={f}>
                  <a href={`#${id(f)}`} className="inline-flex min-h-11 items-center text-sm text-text-primary underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    {errors[f]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="grid gap-6 sm:grid-cols-2">
          <Field fid={id("name")} error={errors.name} label="Your name">
            <input id={id("name")} name="name" type="text" autoComplete="name" required minLength={2} aria-invalid={!!errors.name} aria-describedby={describe("name")} className={`${fieldBase} min-h-12 ${errors.name ? "border-danger" : "border-border"}`} />
          </Field>
          <Field fid={id("email")} error={errors.email} label="Email address">
            <input id={id("email")} name="email" type="email" autoComplete="email" required aria-invalid={!!errors.email} aria-describedby={describe("email")} className={`${fieldBase} min-h-12 ${errors.email ? "border-danger" : "border-border"}`} />
          </Field>
        </div>

        <Field fid={id("organisation")} error={errors.organisation} label="Organisation" optional>
          <input id={id("organisation")} name="organisation" type="text" autoComplete="organization" className={`${fieldBase} min-h-12 border-border`} />
        </Field>

        <Field fid={id("building")} error={errors.building} label={variant.buildingLabel ?? "What are you building?"} hint={variant.buildingHint ?? "A sentence or two is enough."}>
          <textarea id={id("building")} name="building" rows={4} required minLength={10} placeholder={context.placeholder} aria-invalid={!!errors.building} aria-describedby={describe("building", true)} className={`${fieldBase} py-3 ${errors.building ? "border-danger" : "border-border"}`} />
        </Field>

        <Field fid={id("stage")} error={errors.stage} label={variant.stageLabel ?? "Current stage"}>
          <select id={id("stage")} name="stage" required defaultValue="" aria-invalid={!!errors.stage} aria-describedby={describe("stage")} className={`${fieldBase} min-h-12 ${errors.stage ? "border-danger" : "border-border"}`}>
            <option value="" disabled>
              Select a stage
            </option>
            {stages.map((s) => (
              <option key={s} value={s} className="bg-surface-1">
                {s}
              </option>
            ))}
          </select>
        </Field>

        <Field fid={id("need")} error={errors.need} label={variant.needLabel ? `${variant.needLabel}?` : "What do you need from us?"}>
          <textarea id={id("need")} name="need" rows={4} required minLength={10} aria-invalid={!!errors.need} aria-describedby={describe("need")} className={`${fieldBase} py-3 ${errors.need ? "border-danger" : "border-border"}`} />
        </Field>

        {/* Honeypot: hidden from people and assistive technology; bots fill it. */}
        <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
          <label>
            Leave this field empty
            <input type="text" name="website" tabIndex={-1} autoComplete="off" />
          </label>
        </div>

        <div className="border-t border-border/60 pt-6">
          <div>
            <label htmlFor={id("consent")} className="flex min-h-11 items-start gap-3 text-sm leading-relaxed text-text-secondary">
              <input id={id("consent")} name="consent" type="checkbox" required aria-invalid={!!errors.consent} aria-describedby={describe("consent")} className="mt-1 h-5 w-5 shrink-0 accent-[var(--color-accent,#C6F115)]" />
              <span>
                I agree that Frixel Labs stores my message and emails me a confirmation and a reply. How we handle it is explained in our{" "}
                <Link href={variant.privacyHref ?? "/privacy"} className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                  privacy notice
                </Link>
                .
              </span>
            </label>
            {errors.consent && (
              <p id={`${id("consent")}-error`} className="mt-1 text-sm text-danger">
                {errors.consent}
              </p>
            )}
          </div>
          <Button type="submit" size="lg" disabled={state === "sending"} className="mt-4 w-full max-sm:h-auto max-sm:min-h-12 max-sm:py-2 max-sm:whitespace-normal sm:w-auto">
            {state === "sending" ? "Sending…" : "Send message"}
          </Button>
          <div role="status" aria-live="polite" className="mt-4 text-sm text-text-secondary">
            {state === "sent" ? SUCCESS_MESSAGE : ""}
          </div>
          {state === "failed" && (
            <div role="alert" className="mt-4 rounded-lg border border-danger/60 bg-danger/[0.06] p-4 text-sm text-text-primary">
              <p>{failure}</p>
              <a href={fallbackHref} className="mt-2 inline-flex min-h-11 items-center text-text-primary underline underline-offset-4 hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                Or email us directly
              </a>
            </div>
          )}
        </div>
      </form>
    </Glass>
  );
}
