import type { QuestionFeedbackData } from "@/features/learn/types";
import { PILOT } from "./content";

export const q = PILOT.question;
const correctIds: string[] = q.options.filter((o) => "correct" in o).map((o) => o.id);

/** Builds the same feedback shape the API returns. Nothing is sent anywhere. */
export function feedbackFor(selected: string, reveal: boolean): QuestionFeedbackData {
  const ok = correctIds.includes(selected);
  const opt = q.options.find((o) => o.id === selected);
  return {
    questionId: "demo", correct: ok, selectedOptionIds: [selected], sectionRef: q.sectionRef, outcomeRefs: [2],
    hintHtml: q.hintHtml,
    optionFeedback: !ok && opt && "why" in opt ? [{ optionId: selected, html: opt.why }] : [],
    ...(ok || reveal ? { correctOptionIds: correctIds, explanationHtml: q.explanationHtml } : {}),
  };
}

