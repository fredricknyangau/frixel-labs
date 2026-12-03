"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button, buttonClass } from "@/components/ui/button";
import { useTimer } from "@/features/learn/shell/timer-context";
import { apiSend } from "@/lib/client-api";
import { routes } from "@/lib/routes";

/**
 * Another session is mid-way (a focus block is running or paused for it). One session and one timer at a time, across devices,
 * so this page does not start a second one: go back to the open one, or close it (no penalty: minutes and notes are kept) and start here.
 */
export function SessionConflict({ openSessionId, title, backHref, thisLabel }: { openSessionId: string; title: string; backHref: { course: string; lesson: string } | "own"; thisLabel: string }) {
  const router = useRouter();
  const { clear } = useTimer();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  async function closeAndStart() {
    setBusy(true); setErr("");
    const r = await apiSend("POST", `/academy/me/sessions/${openSessionId}/abandon`);
    setBusy(false);
    if (r.ok) { clear(); router.refresh(); } else setErr(r.message ?? "Could not close that session. Try again.");
  }
  const back = backHref === "own" ? routes.ownSessionHref(true) : routes.lessonHref(backHref.course, backHref.lesson);
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto flex w-full max-w-3xl flex-1 flex-col gap-4 py-12 focus:outline-none">
      <p className="fx-mono-label text-fx-subtle">ANOTHER SESSION IS ACTIVE</p>
      <h1 className="fx-title">You are mid-session on {title}.</h1>
      <p className="m-0 max-w-prose text-text-secondary">A focus block is running for it. There is one session and one timer at a time, shared across your devices, so {thisLabel} has not been started. Closing the open session keeps your minutes and notes; nothing is lost and there is no penalty.</p>
      <div className="flex flex-wrap gap-3">
        <Link href={back} className={`${buttonClass({ shape: "md", size: "lg" })} no-underline`}>Back to {title}</Link>
        <Button shape="md" size="lg" type="button" variant="outline" disabled={busy} onClick={closeAndStart}>Close it and start {thisLabel}</Button>
      </div>
      <p role="alert" className="m-0 text-sm font-semibold text-error-text">{err}</p>
    </main>
  );
}
