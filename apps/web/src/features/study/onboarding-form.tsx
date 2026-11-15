"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Eyebrow, HandTitle } from "./paper";
import { apiSend } from "./study-api";
import type { Prefs } from "./types";
import { ArrowRightIcon } from "@/components/ui/icons";
import { Chip } from "./chip";
import { Button } from "@/components/ui/button";
import { NotebookPage } from "@/components/notebook";
import { paths } from "@/lib/routes";

const LEVELS = [["new_to_tech", "New to tech"], ["some_experience", "I have written some code"], ["working_developer", "I work as a developer"]] as const;
const GOALS = ["Build and ship a small API", "Get my first developer job", "Work better with AI tools", "Not sure yet"] as const;

/**
 * First-login onboarding (slice E6): only the questions that change what the learner sees, each saying why it is asked.
 * Experience level routes them (new to tech opens Start here); the goal is stored on their private profile and shown on the
 * dashboard. Reading style, focus length and weekly target default sensibly and live in Profile, where they can be changed.
 * Idempotent on the server; learners who answered the old four questions keep those answers.
 */
export function OnboardingForm({ initial, initialGoal }: { initial: Prefs; initialGoal: string }) {
  const router = useRouter();
  const [level, setLevel] = useState<Prefs["experienceLevel"]>(initial.experienceLevel);
  const [goal, setGoal] = useState<string>(GOALS.includes(initialGoal as (typeof GOALS)[number]) ? initialGoal : "");
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!level) { setError("Please answer the first question."); return; }
    if (!goal) { setError("Please choose what you want to be able to do, or “Not sure yet”."); return; }
    setBusy(true); setError("");
    const r = await apiSend<{ startHere: boolean }>("POST", "/academy/me/onboarding", { experienceLevel: level, learningGoal: goal });
    setBusy(false);
    if (!r.ok) { setError(r.message ?? "Could not save. Try again."); return; }
    router.push(r.data.startHere ? paths.start() : paths.learn()); router.refresh();
  }
  const q = "mt-6 text-sm font-semibold";
  const why = "mb-2 mt-1 text-sm";
  return (
    <NotebookPage as="div" className="mx-auto max-w-3xl">
      <Eyebrow>WELCOME · TWO QUESTIONS</Eyebrow>
      <HandTitle>Set up your notebook</HandTitle>
      <form onSubmit={save} noValidate>
        <fieldset aria-describedby="why-level"><legend className={q}>How much have you built with code?</legend>
          <p id="why-level" className={why} style={{ color: "var(--ink-soft)" }}>So we can start you at the right place.</p>
          <div className="flex flex-wrap gap-2">{LEVELS.map(([v, l]) => <Chip key={v} surface="paper" on={level === v} onClick={() => setLevel(v)}>{l}</Chip>)}</div></fieldset>
        <fieldset aria-describedby="why-goal"><legend className={q}>What do you want to be able to do?</legend>
          <p id="why-goal" className={why} style={{ color: "var(--ink-soft)" }}>So your dashboard keeps that goal in front of you. Only you can see it.</p>
          <div className="flex flex-wrap gap-2">{GOALS.map((g) => <Chip key={g} surface="paper" on={goal === g} onClick={() => setGoal(g)}>{g}</Chip>)}</div></fieldset>
        <p className="mt-6 text-sm" style={{ color: "var(--ink-soft)" }}>Everything else (reading style, focus length, weekly target) starts with a sensible default. You can change it any time in your profile.</p>
        <div role="alert">{error && <p className="mt-4 font-semibold note-red">{error}</p>}</div>
        <Button shape="md" type="submit" className="mt-6" disabled={busy}>{busy ? "Saving…" : <>{level === "new_to_tech" ? "Save and open Start here" : "Save and open my dashboard"}<ArrowRightIcon className="ml-1.5" /></>}</Button>
      </form>
    </NotebookPage>
  );
}
