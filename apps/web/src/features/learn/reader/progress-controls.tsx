"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import type { ProgressView } from "../types";

/**
 * Reports "viewed" once when the lesson is shown, and lets the learner confirm
 * "understood". The SERVER decides whether that completes the lesson (a quiz,
 * if present, must also be passed); this component only displays the result.
 */
export function ProgressControls({ courseSlug, lessonSlug, initialStatus, hasAssessment }: { courseSlug: string; lessonSlug: string; initialStatus: string; hasAssessment: boolean }) {
  const router = useRouter();
  const base = `/learn/courses/${encodeURIComponent(courseSlug)}/lessons/${encodeURIComponent(lessonSlug)}/progress`;
  const [view, setView] = useState<ProgressView | null>(initialStatus === "completed" ? { status: "completed", viewed: true, understood: true, completed: true, hasAssessment } : null);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    apiSend<ProgressView>("POST", base, { action: "viewed" }).then((r) => { if (r.ok) setView(r.data); });
  }, [base]);

  async function understood() {
    setBusy(true);
    setMessage("");
    const r = await apiSend<ProgressView>("POST", base, { action: "understood" });
    setBusy(false);
    if (!r.ok) return setMessage(r.message ?? "Could not save your progress. Try again.");
    setView(r.data);
    setMessage(r.data.completed ? "Lesson completed. Nice work." : hasAssessment ? "Saved. Pass the quiz below to complete this lesson." : "Saved.");
    router.refresh();
  }

  return (
    <section aria-labelledby="progress-h" className="rounded-lg border border-border bg-surface-1 p-4">
      <h2 id="progress-h" className="text-sm font-semibold">Your progress</h2>
      <p className="mt-2 text-sm text-text-secondary">
        {view?.completed ? "This lesson is completed. You can revisit it any time; your completion is kept." : "When you have read the lesson, confirm it. " + (hasAssessment ? "Completing also needs a passed quiz." : "")}
      </p>
      {!view?.completed && (
        <Button type="button" size="lg" className="mt-3 w-full sm:w-auto" onClick={understood} disabled={busy || !view?.viewed}>
          {view?.understood ? "Marked as understood" : "Mark as understood"}
        </Button>
      )}
      <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm">{message}</p>
    </section>
  );
}
