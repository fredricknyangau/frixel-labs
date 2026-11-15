"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import { errorClass, fieldClass, labelClass } from "@/features/auth/styles";
import { pageError, pageField, pageLabel } from "@/components/notebook";
import { capstoneApiPath } from "@/lib/api-paths";

export function ProjectForm({ slug }: { slug: string }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    const r = await apiSend("POST", capstoneApiPath(slug, "/project"), { title: String(f.get("title")), summary: String(f.get("summary")) });
    setBusy(false);
    if (!r.ok) return setError(r.status === 400 ? "Please give a title (3+ characters) and a summary (10+ characters)." : (r.message ?? "Could not create the project."));
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} noValidate className="mt-4 max-w-xl">
      <label htmlFor="title" className={pageLabel}>Project title</label>
      <input id="title" name="title" required minLength={3} maxLength={120} className={pageField} />
      <label htmlFor="summary" className={`${pageLabel} mt-4`}>What will you build? (a few sentences)</label>
      <textarea id="summary" name="summary" required minLength={10} maxLength={2000} rows={4} className={`${pageField} py-2`} />
      <div role="alert" aria-live="assertive">{error && <p className={pageError}>{error}</p>}</div>
      <Button shape="md" type="submit" size="lg" className="mt-4" disabled={busy}>{busy ? "Creating…" : "Start my project"}</Button>
    </form>
  );
}

export function SubmissionForm({ slug, stage }: { slug: string; stage: number }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    const f = new FormData(e.currentTarget);
    const links = String(f.get("links")).split("\n").map((l) => l.trim()).filter(Boolean);
    const r = await apiSend("POST", capstoneApiPath(slug, `/milestones/${stage}/submissions`), { links, notes: String(f.get("notes")) });
    setBusy(false);
    if (!r.ok) {
      const problems = (r.details as { links?: string[] } | undefined)?.links;
      return setError(problems?.join(" ") ?? r.message ?? "Could not submit.");
    }
    router.refresh();
  }
  return (
    <form onSubmit={onSubmit} noValidate className="mt-3">
      <label htmlFor={`links-${stage}`} className={labelClass}>Evidence links (one per line, up to 5)</label>
      <textarea id={`links-${stage}`} name="links" rows={3} aria-describedby={`hint-${stage}`} className={`${fieldClass} py-2 font-mono text-sm`} />
      <p id={`hint-${stage}`} className="mt-1 text-sm text-text-secondary">Repository, document or deployed URL. Do not include passwords, tokens or real users&apos; personal data.</p>
      <label htmlFor={`notes-${stage}`} className={`${labelClass} mt-3`}>Notes</label>
      <textarea id={`notes-${stage}`} name="notes" rows={4} maxLength={4000} className={`${fieldClass} py-2`} />
      <div role="alert" aria-live="assertive">{error && <p className={errorClass}>{error}</p>}</div>
      <Button shape="md" type="submit" size="md" className="mt-3" disabled={busy}>{busy ? "Submitting…" : "Submit for review"}</Button>
    </form>
  );
}
