"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { apiSend } from "@/lib/client-api";
import { CheckIcon } from "@/components/ui/icons";

const EXPERIENCE = [["new_to_tech", "New to coding"], ["some_experience", "Some coding"], ["working_developer", "Working developer"]] as const;
const HOURS = [["1-3", "1–3 hours"], ["4-7", "4–7 hours"], ["8-14", "8–14 hours"], ["15+", "15 or more"]] as const;
const DEVICES = [["phone", "Phone"], ["laptop", "Laptop"], ["both", "Both"]] as const;
const MAX_WHY = 500;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const input = "min-h-12 rounded-md border bg-black px-3 py-3 text-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";
const bad = "border-[#F2A07B]";
const ok = "border-[#6B6B6B]";
const err = "text-[0.8125rem] text-[#F2A07B]";

type Errors = { name?: string; email?: string; consent?: string };

/**
 * "Request pilot access" (Main board). Posts to the existing stored AccessRequest API (rate limits, consent and honeypot
 * stay server-side). Errors show inline per field AND as one summary that takes focus. The Academy is free during the pilot.
 */
export function AccessRequestForm({ course, privacyHref }: { course?: string; privacyHref: string }) {
  const [v, setV] = useState({ name: "", email: "", why: "", experienceLevel: "new_to_tech", hoursPerWeek: "4-7", device: "phone", consent: false });
  const [tried, setTried] = useState(false);
  const [serverError, setServerError] = useState("");
  const [state, setState] = useState<"idle" | "busy" | "done">("idle");
  const summary = useRef<HTMLDivElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);

  const errors: Errors = {};
  if (!v.name.trim()) errors.name = "Enter your name.";
  if (!v.email.trim()) errors.email = "Enter your email address.";
  else if (!EMAIL.test(v.email.trim())) errors.email = "Enter an email like amina@example.com.";
  if (!v.consent) errors.consent = "Tick the box so we can store your answers and email you.";
  const shown = tried ? errors : {};
  const count = Object.keys(shown).length;
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => setV((p) => ({ ...p, [k]: val }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setServerError("");
    if (Object.keys(errors).length) { setTried(true); setTimeout(() => summary.current?.focus(), 0); return; }
    setState("busy");
    const r = await apiSend("POST", "/academy/access-requests", { name: v.name.trim(), email: v.email.trim(), courseSlug: course, experienceLevel: v.experienceLevel, hoursPerWeek: v.hoursPerWeek, device: v.device, motivation: v.why.trim(), consent: true, website: honeypot.current?.value ?? "" });
    if (r.ok) { setState("done"); return; }
    setState("idle");
    setServerError(r.status === 429 ? "Too many requests from this connection. Please try again in an hour." : r.status === 400 ? "Some answers need fixing. Check the email address and keep your note under 500 characters." : (r.message ?? "Could not send your request. Please try again."));
    setTimeout(() => summary.current?.focus(), 0);
  }

  if (state === "done") {
    return (
      <div role="status" className="flex flex-col gap-3.5 rounded-xl border border-[#5E7418] bg-[#0B0E05] p-7">
        <p className="inline-flex items-center gap-1.5 font-mono text-xs tracking-[0.1em] text-accent"><CheckIcon />REQUEST RECEIVED</p>
        <h3 className="text-2xl font-semibold">We have your request, {v.name.trim().split(/\s+/)[0]}.</h3>
        <p className="text-[0.9375rem] leading-relaxed text-fx-muted">Thanks. We&apos;ve sent a confirmation to your email; we review requests within 48 hours. Check your spam folder if you don&apos;t see it. A request is not an enrolment and does not promise a place or a date. In the meantime, here is how a session works.</p>
        <div className="flex flex-wrap gap-3">
          <Link href="/#how-it-works" className="inline-flex min-h-12 items-center rounded-md bg-accent px-[18px] font-semibold text-canvas no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">See how a session works</Link>
          <button type="button" onClick={() => { setState("idle"); setV((p) => ({ ...p, email: "", consent: false })); setTried(false); }} className="min-h-12 rounded-md border border-[#6B6B6B] px-[18px] font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Use a different email</button>
        </div>
      </div>
    );
  }

  return (
    <form noValidate onSubmit={submit} aria-label="Request pilot access" className="flex flex-col gap-[18px] rounded-xl border border-neutral-4 bg-[#0A0A0A] p-7">
      <p className="text-[0.8125rem] text-fx-muted">Fields marked <span aria-hidden="true">*</span><span className="sr-only">with an asterisk</span> are required. <strong className="text-[#F5F5F5]">Free during the pilot.</strong> We never ask for payment details.</p>
      <div ref={summary} tabIndex={-1} role={count > 0 || serverError ? "alert" : undefined} className={count > 0 || serverError ? "rounded-lg border border-[#F2A07B] bg-[#1A0F0A] px-3.5 py-3 text-sm focus:outline-2 focus:outline-accent" : "sr-only"}>
        {serverError || (count > 0 ? (count === 1 ? "One thing to fix before we can send this: see the highlighted field." : `${count} things to fix before we can send this: see the highlighted fields.`) : "")}
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(200px,1fr))] gap-4">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-name" className="text-[0.8125rem] text-[#D4D4D4]">Name *</label>
          <input id="f-name" type="text" autoComplete="name" maxLength={120} value={v.name} onChange={(e) => set("name", e.target.value)} aria-invalid={shown.name ? true : undefined} aria-describedby="f-name-err" className={`${input} ${shown.name ? bad : ok}`} />
          <span id="f-name-err" className={err}>{shown.name}</span>
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="f-email" className="text-[0.8125rem] text-[#D4D4D4]">Email *</label>
          <input id="f-email" type="email" autoComplete="email" inputMode="email" maxLength={254} value={v.email} onChange={(e) => set("email", e.target.value)} aria-invalid={shown.email ? true : undefined} aria-describedby="f-email-err" className={`${input} ${shown.email ? bad : ok}`} />
          <span id="f-email-err" className={err}>{shown.email}</span>
        </div>
      </div>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(160px,1fr))] gap-4">
        <label className="flex flex-col gap-1.5 text-[0.8125rem] text-[#D4D4D4]">Coding experience
          <select value={v.experienceLevel} onChange={(e) => set("experienceLevel", e.target.value)} className={`${input} ${ok}`}>{EXPERIENCE.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="flex flex-col gap-1.5 text-[0.8125rem] text-[#D4D4D4]">Hours per week
          <select value={v.hoursPerWeek} onChange={(e) => set("hoursPerWeek", e.target.value)} className={`${input} ${ok}`}>{HOURS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="flex flex-col gap-1.5 text-[0.8125rem] text-[#D4D4D4]">Main device
          <select value={v.device} onChange={(e) => set("device", e.target.value)} className={`${input} ${ok}`}>{DEVICES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </div>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="f-why" className="text-[0.8125rem] text-[#D4D4D4]">Why this course? <span className="text-fx-subtle">(optional)</span></label>
        <textarea id="f-why" rows={3} maxLength={MAX_WHY} value={v.why} onChange={(e) => set("why", e.target.value)} aria-describedby="f-why-count" className={`${input} resize-y ${ok}`} />
        <span id="f-why-count" className="text-right text-xs text-fx-subtle">{v.why.length} of {MAX_WHY} characters</span>
      </div>
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}><label>Leave this empty<input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <div className="flex flex-col gap-1.5">
        <label className="flex cursor-pointer items-start gap-3 text-sm leading-normal text-[#D4D4D4]">
          <input type="checkbox" checked={v.consent} onChange={(e) => set("consent", e.target.checked)} aria-invalid={shown.consent ? true : undefined} aria-describedby="f-consent-err" className="mt-0.5 size-5 flex-none accent-[#C6F115]" />
          <span>I agree to Frixel Labs storing these answers to plan the pilot and to email me about it. * <Link href={privacyHref} className="underline underline-offset-4">What we store and why</Link>.</span>
        </label>
        <span id="f-consent-err" className={err}>{shown.consent}</span>
      </div>
      <button type="submit" disabled={state === "busy"} className="min-h-12 rounded-md bg-accent px-5 py-3.5 text-[0.9375rem] font-semibold text-canvas disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">{state === "busy" ? "Sending…" : "Request pilot access"}</button>
    </form>
  );
}
