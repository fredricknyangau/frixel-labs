import type { MapLesson } from "@/features/study/types";

export type ModuleStatus = "done" | "current" | "next" | "locked";
export type ModuleRow = { key: string; number: string | null; title: string; status: ModuleStatus; completed: number; total: number; label: string; lessons: MapLesson[] };

/** "02-instructions-and-structure" -> "02". Modules without a numeric prefix have no number. */
export const moduleNumber = (slug: string): string | null => /^(\d{1,2})(?:-|$)/.exec(slug)?.[1]?.padStart(2, "0") ?? null;

/**
 * Group a course's lessons into modules and derive each module's state from its lessons' real states:
 * all completed => done; any started or completed => current ("n / m"); an unlocked, untouched module => next;
 * every lesson locked => locked. (The lesson `state` values come from the API.)
 */
export function groupModules(lessons: (MapLesson & { moduleSlug?: string })[]): ModuleRow[] {
  const order: string[] = [];
  const by = new Map<string, (MapLesson & { moduleSlug?: string })[]>();
  for (const l of lessons) {
    const key = l.moduleSlug ?? l.moduleTitle;
    if (!by.has(key)) { by.set(key, []); order.push(key); }
    by.get(key)!.push(l);
  }
  return order.map((key) => {
    const ls = by.get(key)!;
    const completed = ls.filter((l) => l.state === "completed").length;
    const started = ls.some((l) => l.state === "in_progress") || completed > 0;
    const unlocked = ls.some((l) => l.state !== "locked");
    const status: ModuleStatus = completed === ls.length ? "done" : started ? "current" : unlocked ? "next" : "locked";
    const label = status === "done" ? "DONE" : status === "current" ? `${completed} / ${ls.length}` : status === "next" ? "NEXT" : "LOCKED";
    return { key, number: moduleNumber(ls[0]!.moduleSlug ?? ""), title: ls[0]!.moduleTitle, status, completed, total: ls.length, label, lessons: ls };
  });
}
