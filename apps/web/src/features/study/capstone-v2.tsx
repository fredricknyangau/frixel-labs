"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { apiSend } from "./study-api";
import { useDraft } from "./use-draft";

export type DecisionRecord = { id: string; version: number; versions: number; title: string; context: string; options: string; decision: string; consequences: string };
const inp = "mt-1 block min-h-11 w-full rounded-lg border border-border bg-black px-3 py-2 text-base";

/** Decision records (G7): learner-authored. Editing saves a NEW version; earlier versions are kept. */
export function DecisionRecords({ slug, items, template }: { slug: string; items: DecisionRecord[]; template: string }) {
  const router = useRouter();
  const [editing, setEditing] = useState<DecisionRecord | null>(null);
  const [draft, setDraft, clear] = useDraft(`decision-${slug}`, "");
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget); const body = Object.fromEntries(["title", "context", "options", "decision", "consequences"].map((k) => [k, String(f.get(k) ?? "").trim()]));
    if (Object.values(body).some((v) => !v)) { setMsg("Fill in every box (use the template as a guide)."); return; }
    setBusy(true); setMsg("");
    const r = editing ? await apiSend("PUT", `/learn/capstone/${slug}/decision-records/${editing.id}`, body) : await apiSend("POST", `/learn/capstone/${slug}/decision-records`, body);
    setBusy(false);
    if (!r.ok) { setMsg(r.status === 400 ? "Title needs 3+ characters; each box must be under 4000." : (r.message ?? "Could not save. Try again.")); return; }
    clear(); setEditing(null); setMsg("Saved."); router.refresh();
  }
  return (
    <section aria-labelledby="dr-h" className="mt-10">
      <h2 id="dr-h" className="text-h3 font-medium">Decision records</h2>
      <p className="mt-1 text-sm text-text-secondary">Write down why you chose what you chose. Reviewers read these in your defence. Editing keeps the earlier version.</p>
      <details className="mt-2 text-sm"><summary className="min-h-11 cursor-pointer py-2">Template</summary><pre className="whitespace-pre-wrap rounded-lg border border-border p-3 text-text-secondary">{template}</pre></details>
      <ul className="mt-3 space-y-3">{items.map((r) => <li key={r.id} className="rounded-xl border border-border p-4 text-sm"><p className="font-medium">{r.title} <span className="font-mono text-xs text-text-secondary">v{r.version}{r.versions > 1 ? ` of ${r.versions}` : ""}</span></p>
        <p className="mt-1"><span className="text-text-secondary">Decision: </span>{r.decision}</p><button className="mt-2 min-h-11 rounded-full border border-border px-4" onClick={() => setEditing(r)}>Edit (saves a new version)</button></li>)}</ul>
      <form key={editing?.id ?? "new"} onSubmit={save} noValidate className="mt-4 space-y-3 rounded-xl border border-border p-4">
        <h3 className="font-medium">{editing ? `Edit: ${editing.title}` : "New decision record"}</h3>
        {(["title", "context", "options", "decision", "consequences"] as const).map((k) => (
          <div key={k}><label htmlFor={`dr-${k}`} className="text-sm font-medium capitalize">{k}</label>
            {k === "title" ? <input id={`dr-${k}`} name={k} maxLength={120} defaultValue={editing?.[k]} className={inp} /> : <textarea id={`dr-${k}`} name={k} rows={3} maxLength={4000} defaultValue={editing?.[k] ?? (k === "context" ? draft : "")} onChange={k === "context" ? (e) => setDraft(e.target.value) : undefined} className={inp} />}</div>
        ))}
        <div className="flex flex-wrap items-center gap-3"><button disabled={busy} className="min-h-11 rounded-full bg-accent px-5 text-sm font-medium text-canvas">{editing ? "Save new version" : "Save record"}</button>{editing && <button type="button" className="min-h-11 rounded-full border border-border px-4 text-sm" onClick={() => setEditing(null)}>Cancel</button>}<p role="status" className="text-sm">{msg}</p></div>
      </form>
    </section>
  );
}

export function AiDisclosure({ slug, initial, template }: { slug: string; initial: { toolsUsed: string; usedFor: string; verified: string } | null; template: string }) {
  const router = useRouter(); const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);
  async function save(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); const f = new FormData(e.currentTarget);
    const body = { toolsUsed: String(f.get("toolsUsed") ?? "").trim(), usedFor: String(f.get("usedFor") ?? "").trim(), verified: String(f.get("verified") ?? "").trim() };
    if (!body.toolsUsed || !body.usedFor || !body.verified) { setMsg('Fill in all three. If you used no AI, write "none".'); return; }
    setBusy(true); const r = await apiSend("PUT", `/learn/capstone/${slug}/ai-disclosure`, body); setBusy(false);
    setMsg(r.ok ? "Saved." : (r.message ?? "Could not save.")); if (r.ok) router.refresh();
  }
  return (
    <section aria-labelledby="ai-h" className="mt-10">
      <h2 id="ai-h" className="text-h3 font-medium">AI-use disclosure</h2>
      <p className="mt-1 text-sm text-text-secondary">Which tools you used, what for, and what you checked. This is normal professional practice. It is kept private to you and your reviewer unless you share it.</p>
      <details className="mt-2 text-sm"><summary className="min-h-11 cursor-pointer py-2">Template</summary><pre className="whitespace-pre-wrap rounded-lg border border-border p-3 text-text-secondary">{template}</pre></details>
      <form onSubmit={save} noValidate className="mt-3 space-y-3 rounded-xl border border-border p-4">
        {([["toolsUsed", "Tools used"], ["usedFor", "What for"], ["verified", "What I verified"]] as const).map(([k, l]) => <div key={k}><label htmlFor={`ai-${k}`} className="text-sm font-medium">{l}</label><textarea id={`ai-${k}`} name={k} rows={2} maxLength={2000} defaultValue={initial?.[k]} className={inp} /></div>)}
        <div className="flex items-center gap-3"><button disabled={busy} className="min-h-11 rounded-full bg-accent px-5 text-sm font-medium text-canvas">Save disclosure</button><p role="status" className="text-sm">{msg}</p></div>
      </form>
    </section>
  );
}
