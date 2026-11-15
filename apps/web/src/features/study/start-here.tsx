"use client";
import Link from "next/link";
import { useState } from "react";
import { Eyebrow, HandTitle, HandNote } from "./paper";
import { apiSend } from "./study-api";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { NotebookPage } from "@/components/notebook";
import { routes } from "@/lib/routes";

type Step = { id: string; text: string };

/** Start here (#8): the setup guide as a tick-off checklist. Progress is saved per account. */
export function StartHere({ guideSlug, steps, done: initial, verifiedOn }: { guideSlug: string; steps: Step[]; done: string[]; verifiedOn: string[] }) {
  const [done, setDone] = useState(new Set(initial)); const [msg, setMsg] = useState("");
  async function toggle(id: string) {
    const on = !done.has(id);
    setDone((d) => { const n = new Set(d); if (on) n.add(id); else n.delete(id); return n; });
    const r = await apiSend("PUT", "/academy/me/setup-progress", { stepKey: id, done: on });
    if (!r.ok) { setDone((d) => { const n = new Set(d); if (on) n.delete(id); else n.add(id); return n; }); setMsg("Could not save that tick. Try again."); } else setMsg("");
  }
  const pct = steps.length ? Math.round((done.size / steps.length) * 100) : 0;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 expanded:grid-cols-[minmax(0,1fr)_300px]">
      <NotebookPage as="section" aria-labelledby="s-h">
        <Eyebrow>STEP 0 · BEFORE YOUR FIRST LESSON</Eyebrow>
        <HandTitle id="s-h">New to tech? Start here.</HandTitle>
        <p className="ink-body mb-4 max-w-xl">We set up your developer machine one step at a time. Each step in the guide says what it is, the exact command, what you should see, and the common failures.</p>
        <p className="mb-4 max-w-xl text-sm" style={{ color: "var(--ink-soft)" }}>You need a <strong>laptop</strong> for setup and the capstone. Reading lessons, quizzes and the journal work fine on a phone.</p>
        <ol className="flex flex-col gap-3">
          {steps.map((s) => (
            <li key={s.id} className="grid grid-cols-[44px_minmax(0,1fr)] items-start gap-3">
              <button type="button" aria-pressed={done.has(s.id)} aria-label={`${done.has(s.id) ? "Mark not done" : "Mark done"}: ${s.text}`} onClick={() => toggle(s.id)}
                className="size-11 rounded-[10px] border-2 text-xl font-bold" style={{ borderColor: done.has(s.id) ? "var(--color-accent)" : "var(--ink-soft)", background: done.has(s.id) ? "var(--color-accent)" : "transparent", color: done.has(s.id) ? "var(--color-canvas)" : "var(--ink)" }}>{done.has(s.id) ? <CheckIcon size={20} className="mx-auto" /> : null}</button>
              <p className="pt-2 font-semibold">{s.text} <Link href={routes.guideHref(guideSlug, s.id)} className="ml-1 inline-flex min-h-11 items-center px-1 text-sm font-normal underline">open the step</Link></p>
            </li>
          ))}
        </ol>
        <p role="status" className="mt-3 font-semibold note-red">{msg}</p>
      </NotebookPage>
      <aside className="flex flex-col gap-4">
        <div className="rounded-2xl border border-border p-5"><p className="text-sm text-text-secondary">Your setup</p>
          <p className="my-1 text-3xl font-bold">{done.size} <span className="text-base font-medium text-text-secondary">of {steps.length} done</span></p>
          <div className="h-2 rounded-full bg-surface-2" role="presentation"><div className="h-2 rounded-full bg-accent" style={{ width: `${pct}%` }} /></div></div>
        <HandNote>Stuck? The guide lists the common errors and how to fix them safely.</HandNote>
        <div className="rounded-2xl border border-dashed border-neutral-4 p-4 text-sm leading-relaxed text-text-secondary">Verified on <strong className="text-text-primary">{verifiedOn.join(", ") || "no system yet"}</strong>. Other systems are added only after someone has tested every step.</div>
        <Button shape="md" href={routes.mapHref()}>Open my learning map<ArrowRightIcon className="ml-1.5" /></Button>
      </aside>
    </div>
  );
}
