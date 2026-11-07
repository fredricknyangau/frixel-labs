"use client";
import Link from "next/link";
import { useState } from "react";
import { apiSend } from "@/lib/client-api";

const L = [["new_to_tech", "New to tech"], ["some_experience", "I have written some code"], ["working_developer", "I work as a developer"]] as const;
const H = ["1-3", "4-7", "8-14", "15+"] as const;
const D = [["phone", "Phone"], ["laptop", "Laptop"], ["both", "Both"]] as const;
const field = "mt-1 block min-h-11 w-full rounded-lg border border-border bg-black px-3 text-base";

/** Stored request form (replaces the old mailto). Free during the pilot. Errors are announced; the honeypot is hidden from people. */
export function AccessRequestForm({ course, privacyHref }: { course?: string; privacyHref: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done">("idle"); const [error, setError] = useState("");
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const g = (k: string) => String(f.get(k) ?? "").trim();
    if (!g("name") || !g("email")) { setError("Please enter your name and email."); return; }
    if (!g("experienceLevel") || !g("hoursPerWeek") || !g("device")) { setError("Please answer the experience, hours and device questions."); return; }
    if (f.get("consent") !== "on") { setError("Please tick the box to say you agree to us storing this."); return; }
    setState("busy"); setError("");
    const r = await apiSend("POST", "/academy/access-requests", { name: g("name"), email: g("email"), courseSlug: course, experienceLevel: g("experienceLevel"), hoursPerWeek: g("hoursPerWeek"), device: g("device"), motivation: g("motivation"), consent: true, website: g("website") });
    if (r.ok) { setState("done"); return; }
    setState("idle");
    setError(r.status === 429 ? "Too many requests from this connection. Please try again in an hour." : r.status === 400 ? "Some answers need fixing. Check the email address and keep your note under 500 characters." : (r.message ?? "Could not send. Please try again."));
  }
  if (state === "done") return <div role="status" className="rounded-xl border border-success/50 bg-success/10 p-5"><p className="font-semibold">Thank you. We have your request.</p><p className="mt-1 text-sm text-text-secondary">A request is not an enrolment and does not promise a place or a date. If we have room in the pilot, we will email you. The Academy is free during the pilot.</p></div>;
  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <p className="rounded-lg border border-accent/40 bg-accent/[0.06] px-4 py-3 text-sm"><strong>Free during the pilot.</strong> There is nothing to pay, and we never ask for payment details.</p>
      {course && <p className="text-sm text-text-secondary">Course of interest: <span className="font-mono text-text-primary">{course}</span></p>}
      <div><label htmlFor="name" className="text-sm font-medium">Your name</label><input id="name" name="name" autoComplete="name" maxLength={120} className={field} /></div>
      <div><label htmlFor="email" className="text-sm font-medium">Email</label><input id="email" name="email" type="email" autoComplete="email" maxLength={254} className={field} /></div>
      <div><label htmlFor="exp" className="text-sm font-medium">Experience</label><select id="exp" name="experienceLevel" defaultValue="" className={field}><option value="" disabled>Choose one</option>{L.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label htmlFor="hours" className="text-sm font-medium">Hours per week you could study</label><select id="hours" name="hoursPerWeek" defaultValue="" className={field}><option value="" disabled>Choose one</option>{H.map((h) => <option key={h} value={h}>{h}</option>)}</select></div>
      <div><label htmlFor="device" className="text-sm font-medium">Device you will use</label><select id="device" name="device" defaultValue="" className={field}><option value="" disabled>Choose one</option>{D.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
      <div><label htmlFor="motivation" className="text-sm font-medium">What do you want to learn? <span className="font-normal text-text-secondary">(up to 500 characters)</span></label><textarea id="motivation" name="motivation" rows={4} maxLength={500} className={field} /></div>
      <div aria-hidden="true" style={{ position: "absolute", left: "-10000px", width: 1, height: 1, overflow: "hidden" }}><label>Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label></div>
      <label className="flex min-h-11 items-start gap-3 text-sm"><input type="checkbox" name="consent" className="mt-1 size-5 accent-[#C6F115]" /><span>I agree that Frixel Labs stores these answers to consider my request and contact me. <Link href={privacyHref} className="inline-flex min-h-11 items-center underline underline-offset-4">What we store and why</Link>.</span></label>
      <div role="alert" aria-live="assertive">{error && <p className="rounded-lg border border-danger/60 bg-danger/10 px-3 py-2 text-sm">{error}</p>}</div>
      <button type="submit" disabled={state === "busy"} className="inline-flex h-12 items-center rounded-full bg-accent px-6 text-base font-medium text-canvas disabled:opacity-60">{state === "busy" ? "Sending…" : "Send request"}</button>
    </form>
  );
}
