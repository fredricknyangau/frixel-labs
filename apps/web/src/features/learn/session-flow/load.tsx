import Link from "next/link";
import { Assessment } from "@/features/learn/reader/assessment";
import { apiGet, unwrap } from "@/features/learn/session";
import type { AssessmentPayload, AttemptView, LessonPayload } from "@/features/learn/types";
import type { Method, Overview, Prefs, Week } from "@/features/study/types";
import { SessionFlow } from "./session-flow";

const SESSION_METHODS = ["read-annotate", "listen", "practice-first"];

/** Shared by /learn/plan and /learn/study: loads the learner's next lesson and renders the session flow. */
export async function SessionPage({ here, own = false }: { here: string; own?: boolean }) {
  if (own) {
    // An own session has no lesson: the Plan step opens with the answers the learner gave, restored from the server.
    const [methods, prefs] = await Promise.all([apiGet<{ items: Method[] }>("/academy/methods"), apiGet<Prefs>("/academy/me/preferences")]);
    const minutes = prefs.ok ? prefs.data.focusMinutes : 25;
    return (
      <SessionFlow own initialStep="plan" lesson={{ id: "", courseSlug: "", slug: "", title: "Your own session", code: null, bodyHtml: "", summaryHtml: "", hasQuiz: false }}
        methods={(methods.ok ? methods.data.items : []).filter((m) => SESSION_METHODS.includes(m.slug))} defaultMinutes={minutes} defaultBreak={prefs.ok ? prefs.data.breakMinutes : 5}
        defaultSession={minutes <= 25 ? 25 : minutes <= 50 ? 50 : 75} lastFuzzyLine={null} initialNotes={[]} quizSlot={null} />
    );
  }
  const week = unwrap(await apiGet<Week>("/academy/me/week"), here) as Week;
  if (!week.next) {
    return (
      <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-3xl flex-1 py-12 focus:outline-none">
        <h1 className="text-2xl font-semibold">Nothing to study right now</h1>
        <p className="mt-3 text-text-secondary">Everything available is complete, or what is left is locked behind a prerequisite. The roadmap shows why.</p>
        <Link href="/learn/map" className="mt-6 inline-flex min-h-11 items-center rounded-md bg-accent px-5 font-semibold text-canvas">Open the roadmap</Link>
      </main>
    );
  }
  const n = week.next;
  const base = `/learn/courses/${encodeURIComponent(n.courseSlug)}/lessons/${encodeURIComponent(n.lessonSlug)}`;
  const lesson = unwrap(await apiGet<LessonPayload>(base), here) as LessonPayload;
  const [methods, prefs, ov, notes] = await Promise.all([
    apiGet<{ items: Method[] }>("/academy/methods"), apiGet<Prefs>("/academy/me/preferences"), apiGet<Overview>("/academy/me/overview"),
    apiGet<{ items: { id: string; text: string }[] }>(`/academy/me/lessons/${n.lessonId}/notes`),
  ]);
  let quizSlot: React.ReactNode = null;
  if (lesson.assessment) {
    const a = unwrap(await apiGet<AssessmentPayload>(`${base}/assessment`), here) as AssessmentPayload;
    const h = unwrap(await apiGet<{ items: AttemptView[] }>(`${base}/assessment/attempts?limit=20`), here) as { items: AttemptView[] };
    quizSlot = <Assessment courseSlug={n.courseSlug} lessonSlug={n.lessonSlug} data={a} history={h.items} toc={lesson.lesson.toc} />;
  }
  const picked = (methods.ok ? methods.data.items : []).filter((m) => SESSION_METHODS.includes(m.slug)).sort((a, b) => SESSION_METHODS.indexOf(a.slug) - SESSION_METHODS.indexOf(b.slug));
  const minutes = prefs.ok ? prefs.data.focusMinutes : 25;
  const breakMinutes = prefs.ok ? prefs.data.breakMinutes : 5;
  // A planned session defaults to the nearest preset that fits the focus block (25 / 50 / 75).
  const session = minutes <= 25 ? 25 : minutes <= 50 ? 50 : 75;
  return (
    <SessionFlow initialStep="plan" lesson={{ id: n.lessonId, courseSlug: n.courseSlug, slug: n.lessonSlug, title: n.title, code: n.code, bodyHtml: lesson.lesson.bodyHtml, summaryHtml: lesson.lesson.summaryHtml, hasQuiz: !!lesson.assessment }}
      methods={picked} defaultMinutes={minutes} defaultBreak={breakMinutes} defaultSession={session} lastFuzzyLine={ov.ok ? ov.data.lastFuzzyLine : null} initialNotes={notes.ok ? notes.data.items : []} quizSlot={quizSlot} />
  );
}
