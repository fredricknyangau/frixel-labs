"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eyebrow, HandTitle } from "./paper";
import { useShell } from "@/features/learn/shell/shell-context";
import { apiSend, rememberedSession } from "./study-api";
import type { Method, Trial } from "./types";
import { ArrowRightIcon, CheckIcon } from "@/components/ui/icons";
import { Button } from "@/components/ui/button";
import { NotebookPage } from "@/components/notebook";
import { paths } from "@/lib/routes";

const RATINGS = [["helped", "Helped a lot"], ["somewhat", "Somewhat"], ["not", "Not really"]] as const;

/** Method (#6): six methods, a 3-session trial, "did it help?" next to quiz scores, and "make it my default". No learning-styles quiz. */
export function MethodBoard({ methods, trials, defaultMethod }: { methods: Method[]; trials: Trial[]; defaultMethod: string | null }) {
  const { userId } = useShell();
  const router = useRouter();
  const trying = trials.find((t) => t.status === "trying") ?? null;
  const [msg, setMsg] = useState(""); const [busy, setBusy] = useState(false);

  async function call(fn: () => Promise<{ ok: boolean; message?: string; status: number }>, ok: string) {
    setBusy(true); const r = await fn(); setBusy(false);
    setMsg(r.ok ? ok : r.status === 409 ? "You are already trying that one." : (r.message ?? "That did not work. Try again."));
    if (r.ok) router.refresh();
  }
  const rate = (rating: string) => {
    const sid = rememberedSession(userId);
    if (!trying || !sid) { setMsg("Study a session with this method first, then tell us how it went."); return; }
    return call(() => apiSend("POST", `/academy/me/method-trials/${trying.id}/feedback`, { sessionId: sid, rating }), "Thanks, noted.");
  };
  return (
    <NotebookPage as="div">
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 expanded:grid-cols-[minmax(0,1fr)_340px]">
      <section aria-labelledby="m-h">
        <Eyebrow>PICK A LEARNING METHOD</Eyebrow>
        <HandTitle id="m-h">Pick one. Try it. Keep what works.</HandTitle>
        <p className="mb-4 mt-2 text-[var(--page-text-2)]">No &ldquo;learning styles&rdquo; quiz. Try a method for a few sessions, tell us how it went, then make it yours.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          {methods.map((m) => {
            const on = trying?.method.slug === m.slug;
            return (
              <button key={m.id} type="button" aria-pressed={on} disabled={busy || !!trying} onClick={() => call(() => apiSend("POST", "/academy/me/method-trials", { methodId: m.id }), `Trial started: ${m.name}`)}
                className={`min-h-24 rounded-2xl border p-4 text-left ${on ? "border-[var(--ink)] bg-[var(--ink)] text-[var(--paper)]" : "border-[var(--ink-soft)] bg-[var(--card)] text-[var(--ink)] hover:border-[var(--ink)]"} disabled:opacity-60`}>
                <span className="flex items-center justify-between gap-2"><span className="font-semibold">{m.name}</span><span className="font-mono text-[0.6875rem] opacity-80">{m.bestFor}</span></span>
                <span className="mt-1.5 block text-sm leading-relaxed opacity-90">{m.howTo}</span>
                {defaultMethod === m.slug && <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold"><CheckIcon />Your default</span>}
              </button>
            );
          })}
        </div>
      </section>
      <aside aria-label="Your trial" className="flex h-fit flex-col gap-3 rounded-2xl border border-[var(--page-field-border)] p-5">
        <p className="text-sm text-[var(--page-text-2)]">{trying ? "Trying now" : "No trial running"}</p>
        {trying ? (
          <>
            <p className="hand text-4xl font-bold leading-none text-[var(--note)]">{trying.method.name}</p>
            <div className="flex items-center gap-2" role="img" aria-label={`${trying.sessionsRated} of ${trying.sessionsTarget} sessions rated`}>
              {Array.from({ length: trying.sessionsTarget }, (_, i) => <span key={i} className={`size-3 rounded-full ${i < trying.sessionsRated ? "bg-[var(--page-text)]" : "border-[1.5px] border-[var(--page-field-border)]"}`} />)}
              <span className="ml-1 text-sm text-[var(--page-text-2)]">session {Math.min(trying.sessionsRated + 1, trying.sessionsTarget)} of {trying.sessionsTarget}</span>
            </div>
            <p className="text-sm font-semibold">Last time, did it help?</p>
            <div className="flex flex-wrap gap-2">{RATINGS.map(([v, l]) => <Button key={v} shape="md" variant="outline" surface="paper" disabled={busy} onClick={() => rate(v)}>{l}</Button>)}</div>
            {trying.sessions.length > 0 && (
              <ul className="space-y-1 text-sm text-[var(--page-text-2)]" aria-label="Ratings next to quiz results">
                {trying.sessions.map((s, i) => <li key={s.sessionId}>Session {i + 1}: {RATINGS.find((r) => r[0] === s.rating)?.[1]} · {s.quiz ? `quiz ${s.quiz.bestPercent}%${s.quiz.passed ? " (passed)" : ""}` : "no quiz in that session"}</li>)}
              </ul>
            )}
            <Button shape="md" variant="outline" surface="paper" disabled={busy} onClick={() => call(() => apiSend("POST", `/academy/me/method-trials/${trying.id}/keep`), "Saved as your default. Change it anytime.")}>Make it my default</Button>
            <Button shape="md" variant="outline" surface="paper" disabled={busy} onClick={() => call(() => apiSend("POST", `/academy/me/method-trials/${trying.id}/drop`), "Dropped. Pick another whenever you like.")}>Drop it</Button>
          </>
        ) : <p className="text-sm text-[var(--page-text-2)]">Choose a method on the left to start a 3-session trial.{defaultMethod ? ` Your default is ${methods.find((m) => m.slug === defaultMethod)?.name ?? defaultMethod}.` : ""}</p>}
        <p role="status" className="hand text-xl text-[var(--note)]">{msg}</p>
        <Button shape="md" onClick={() => router.push(paths.study())}>Start focus session<ArrowRightIcon className="ml-1.5" /></Button>
      </aside>
    </div>
    </NotebookPage>
  );
}
