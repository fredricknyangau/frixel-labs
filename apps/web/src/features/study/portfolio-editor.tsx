"use client";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import Link from "next/link";
import { PortfolioStatus } from "./portfolio-status";
import { apiSend } from "./study-api";

type Choice = { refId: string; title: string };
type Props = {
  choices: { capstoneProjects: Choice[]; decisionRecords: Choice[]; milestoneReviews: Choice[] };
  portfolio: null | { hidden: null | { reason: string; at: string }; slug: string; headline: string; isPublic: boolean; consentedAt: string | null; revokedAt: string | null; items: { kind: string; refId: string }[] };
  /** The full public address, built on the server from the host configuration. Null until a slug is saved. */
  publicUrl: string | null;
  /** Where "start your capstone" goes. */
  capstoneHref: string;
};
const GROUPS = [["capstone_project", "capstoneProjects", "Capstone projects"], ["decision_record", "decisionRecords", "Decision records"], ["milestone_review", "milestoneReviews", "Milestone review results"]] as const;

/** Portfolio editor (G9): choose items, headline and address; explicit consent dialog; revoke at any time. */
export function PortfolioEditor({ choices, portfolio, publicUrl, capstoneHref }: Props) {
  const router = useRouter();
  const [slug, setSlug] = useState(portfolio?.slug ?? ""); const [headline, setHeadline] = useState(portfolio?.headline ?? "");
  const [picked, setPicked] = useState(new Set((portfolio?.items ?? []).map((i) => `${i.kind}|${i.refId}`)));
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const toggle = (k: string) => setPicked((p) => { const n = new Set(p); if (n.has(k)) n.delete(k); else n.add(k); return n; });

  async function save() {
    setBusy(true); setMsg("");
    const items = [...picked].map((k) => { const [kind, refId] = k.split("|"); return { kind, refId }; });
    const r = await apiSend("PUT", "/academy/me/portfolio", { slug, headline, items }); setBusy(false);
    setMsg(r.ok ? "Saved. It stays private until you give consent." : r.status === 409 ? "That address is taken. Choose another." : r.status === 400 ? "Use 3-40 lowercase letters, numbers and hyphens for the address." : (r.message ?? "Could not save."));
    if (r.ok) router.refresh(); return r.ok;
  }
  async function consent() {
    dialog.current?.close(); setBusy(true);
    const r = await apiSend("POST", "/academy/me/portfolio/consent", { confirm: true }); setBusy(false);
    setMsg(r.ok ? "Your portfolio is now public." : (r.message ?? "Could not publish.")); if (r.ok) router.refresh();
  }
  async function revoke() { setBusy(true); const r = await apiSend("POST", "/academy/me/portfolio/revoke"); setBusy(false); setMsg(r.ok ? "Revoked. The page now shows not found." : (r.message ?? "Could not revoke.")); if (r.ok) router.refresh(); }
  const nothingToShare = !portfolio && GROUPS.every(([, key]) => choices[key].length === 0);
  if (nothingToShare) {
    return (
      <section aria-labelledby="pf-empty-h" className="flex flex-col gap-3 rounded-xl border border-dashed border-neutral-4 p-6" data-testid="portfolio-empty">
        <h2 id="pf-empty-h" className="text-lg font-semibold">Nothing to share yet</h2>
        <p className="max-w-prose text-sm text-text-secondary">Your portfolio shows work you choose: capstone projects, decision records and reviewed milestones. Start your capstone and they will appear here.</p>
        <div><Link href={capstoneHref} className="inline-flex min-h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-canvas no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Start your capstone</Link></div>
      </section>
    );
  }
  const state = portfolio?.hidden ? "hidden" : portfolio?.isPublic ? "public" : "private";
  const inp = "mt-1 block min-h-11 w-full rounded-lg border border-border bg-black px-3 text-base";
  return (
    <div className="space-y-6">
      <PortfolioStatus state={state} publicUrl={publicUrl} hiddenReason={portfolio?.hidden?.reason} />
      <div><label htmlFor="pf-slug" className="text-sm font-medium">Address (3-40 lowercase letters, numbers, hyphens)</label><input id="pf-slug" value={slug} onChange={(e) => setSlug(e.target.value.toLowerCase())} className={inp} maxLength={40} /></div>
      <div><label htmlFor="pf-head" className="text-sm font-medium">Headline (up to 120 characters)</label><input id="pf-head" value={headline} onChange={(e) => setHeadline(e.target.value)} className={inp} maxLength={120} /><p className="mt-1 text-xs text-text-secondary">Your name and email are never shown unless you type them here.</p></div>
      {GROUPS.map(([kind, key, label]) => (
        <fieldset key={kind}><legend className="font-medium">{label}</legend>
          {choices[key].length === 0 ? <p className="text-sm text-text-secondary">Nothing to choose yet.</p> : choices[key].map((c) => (
            <label key={c.refId} className="flex min-h-11 items-center gap-3"><input type="checkbox" className="size-5 accent-[#C6F115]" checked={picked.has(`${kind}|${c.refId}`)} onChange={() => toggle(`${kind}|${c.refId}`)} />{c.title}</label>))}
        </fieldset>
      ))}
      <div className="flex flex-wrap items-center gap-3">
        <button className="min-h-11 rounded-full border border-border px-5 text-sm font-medium" disabled={busy} onClick={save}>Save choices</button>
        {!portfolio?.isPublic && <button className="min-h-11 rounded-full bg-accent px-5 text-sm font-medium text-canvas" disabled={busy || !portfolio || portfolio.items.length === 0} onClick={() => dialog.current?.showModal()}>Make public…</button>}
        {portfolio?.isPublic && <button className="min-h-11 rounded-full border border-danger/60 px-5 text-sm font-medium" disabled={busy} onClick={revoke}>Revoke (make private)</button>}
        <p role="status" className="text-sm">{msg}</p>
      </div>
      <dialog ref={dialog} aria-labelledby="consent-h" className="w-[min(32rem,92vw)] rounded-2xl border border-border bg-surface-1 p-6 text-text-primary backdrop:bg-black/70">
        <h2 id="consent-h" className="text-lg font-semibold">Make your portfolio public?</h2>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-text-secondary">
          <li>Anyone with the link can read your headline and the items you ticked. Search engines are asked not to index it.</li>
          <li>Rubric results are labelled &ldquo;reviewed by Frixel Academy (pilot)&rdquo;. Reviewer names and written feedback are not shown.</li>
          <li>Your name, email, journal and AI-use disclosure are never shown.</li>
          <li>You can revoke at any time and the page stops working at once. Copies others already saved cannot be recalled.</li>
        </ul>
        <div className="mt-5 flex flex-wrap gap-3"><button className="min-h-11 rounded-full bg-accent px-5 text-sm font-medium text-canvas" onClick={consent}>I understand. Make it public</button><button className="min-h-11 rounded-full border border-border px-5 text-sm" onClick={() => dialog.current?.close()}>Cancel</button></div>
      </dialog>
    </div>
  );
}
