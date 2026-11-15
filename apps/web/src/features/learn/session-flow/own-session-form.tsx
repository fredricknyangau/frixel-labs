"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useShell } from "@/features/learn/shell/shell-context";
import { Field, input, primaryBtn, SaveStatus } from "@/features/profile/ui";
import { DurationControl } from "@/features/study/duration-control";
import { SESSION } from "@/features/study/lengths";
import { rememberSession } from "@/features/study/study-api";
import type { Method } from "@/features/study/types";
import { fieldErrors } from "@/lib/field-errors";
import { apiSend } from "@/lib/client-api";
import { paths } from "@/lib/routes";

/**
 * Start my own session (slice E7): the learner decides what to study and for how long. Optional lesson (their next one),
 * a goal, a length from the presets or custom (5-240) and an optional method. The session is created on the server and
 * remembered, then the Plan step opens with those answers filled in.
 */
export function OwnSessionForm({ next, methods, defaultMinutes }: { next: { lessonId: string; label: string } | null; methods: Method[]; defaultMinutes: number }) {
  const router = useRouter();
  const { userId } = useShell();
  const [useLesson, setUseLesson] = useState(false);
  const [goal, setGoal] = useState("");
  const [minutes, setMinutes] = useState(defaultMinutes);
  const [lengthOk, setLengthOk] = useState(true);
  const [method, setMethod] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState<Record<string, string>>({});

  async function go(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setFields({});
    if (!useLesson && !goal.trim()) { setFields({ goal: "Write a goal, or choose your next lesson." }); return; }
    if (!lengthOk) { setError("Check the session length."); return; }
    setBusy(true);
    const r = await apiSend<{ id: string }>("POST", "/academy/me/sessions", { ...(useLesson && next ? { lessonId: next.lessonId } : {}), goalText: goal.trim(), plannedMinutes: minutes, methodId: method || undefined });
    setBusy(false);
    if (!r.ok) { if (r.status === 400) setFields(fieldErrors(r.details)); setError(r.message ?? "Could not start the session."); return; }
    rememberSession(userId, r.data.id);
    router.push(useLesson && next ? paths.study() : paths.ownSession(true));
  }
  return (
    <form onSubmit={go} noValidate className="flex flex-col gap-6">
      {next && (
        <fieldset className="flex flex-col gap-1">
          <legend className="mb-1 text-sm font-medium">What do you want to study?</legend>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="radio" name="what" className="size-5 accent-accent" checked={!useLesson} onChange={() => setUseLesson(false)} />My own topic</label>
          <label className="flex min-h-11 items-center gap-3 text-sm"><input type="radio" name="what" className="size-5 accent-accent" checked={useLesson} onChange={() => setUseLesson(true)} />My next lesson: {next.label}</label>
        </fieldset>
      )}
      <Field id="os-goal" label={useLesson ? "Goal (optional)" : "Goal for this session"} counter={`${goal.length}/500`} error={fields.goalText ?? fields.goal}>
        <input id="os-goal" className={input} value={goal} maxLength={500} aria-describedby="os-goal-err" aria-invalid={fields.goal || fields.goalText ? true : undefined} placeholder="Turn a vague instruction into one I can check." onChange={(e) => setGoal(e.target.value)} />
      </Field>
      <DurationControl label="Planned session length" value={minutes} onChange={setMinutes} range={SESSION} onValid={setLengthOk} />
      <Field id="os-method" label="Study method (optional)">
        <select id="os-method" className={input} value={method} onChange={(e) => setMethod(e.target.value)}>
          <option value="">Choose in the plan step</option>
          {methods.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </Field>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" className={primaryBtn} disabled={busy}>{busy ? "Starting…" : "Start my session"}</button>
        <SaveStatus saving={false} message="" error={error} />
      </div>
    </form>
  );
}
