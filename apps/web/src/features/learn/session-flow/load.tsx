import { redirect } from "next/navigation";
import { LessonView } from "@/features/learn/lesson-view";
import { Assessment } from "@/features/learn/reader/assessment";
import { apiGet, unwrap } from "@/features/learn/session";
import { lessonApiPath } from "@/lib/api-paths";
import { paths, routes } from "@/lib/routes";
import type { AssessmentPayload, AttemptView, LessonPayload } from "@/features/learn/types";
import type { Block, Method, Overview, Prefs, Session, Week } from "@/features/study/types";
import { SessionFlow } from "./session-flow";
import { SessionConflict } from "./conflict";
import { Button } from "@/components/ui/button";

const SESSION_METHODS = ["read-annotate", "listen", "practice-first"];

/**
 * Is a focus block running (or paused) for a DIFFERENT session? `lessonId` is this page's lesson, or null for an own session.
 * Returns what the conflict screen needs to name and reach the open session, or null when there is no conflict.
 */
async function openElsewhere(lessonId: string | null) {
  const cur = await apiGet<{ block: Block | null }>("/academy/me/blocks/current");
  const block = cur.ok ? cur.data.block : null;
  if (!block || block.kind !== "focus" || (block.state !== "running" && block.state !== "paused")) return null;
  const s = await apiGet<Session>(`/academy/me/sessions/${block.sessionId}`);
  if (!s.ok || (s.data.status !== "planned" && s.data.status !== "active") || s.data.lessonId === lessonId) return null;
  return { id: s.data.id, title: s.data.lesson ? s.data.lesson.title : "your own session", back: s.data.lesson ? { course: s.data.lesson.courseSlug, lesson: s.data.lesson.slug } : ("own" as const) };
}

/** The study resolver (the bare study route). Sends the learner to the next lesson, or says there is nothing to study. */
export async function StudyResolver() {
  const week = unwrap(await apiGet<Week>("/academy/me/week"), paths.study()) as Week;
  if (week.next) redirect(paths.lesson(week.next.courseSlug, week.next.lessonSlug)); // 307: where "next" points changes as they progress
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-3xl flex-1 py-12 focus:outline-none">
      <h1 className="fx-title">Nothing to study right now</h1>
      <p className="mt-3 text-text-secondary">Everything available is complete, or what is left is locked behind a prerequisite. The roadmap shows why.</p>
      <Button shape="md" href={routes.mapHref()} className="mt-6">Open the roadmap</Button>
    </main>
  );
}

/**
 * The merged lesson page at /learn/study/:course/:lesson (and /learn/study/own?run=1 for a running own session).
 * Mode by state: a locked or completed lesson renders the reader view (lock screen, or review mode); anything else is a session.
 */
export async function SessionPage({ course, lesson, own = false, again = false }: { course?: string; lesson?: string; own?: boolean; again?: boolean }) {
  if (own) {
    const open = await openElsewhere(null);
    if (open) return <SessionConflict openSessionId={open.id} title={open.title} backHref={open.back} thisLabel="your own session" />;
    // An own session has no lesson: the Plan step opens with the answers the learner gave, restored from the server.
    const [methods, prefs] = await Promise.all([apiGet<{ items: Method[] }>("/academy/methods"), apiGet<Prefs>("/academy/me/preferences")]);
    const minutes = prefs.ok ? prefs.data.focusMinutes : 25;
    return (
      <SessionFlow own initialStep="plan" lesson={{ id: "", courseSlug: "", slug: "", title: "Your own session", code: null, bodyHtml: "", summaryHtml: "", hasQuiz: false }}
        methods={(methods.ok ? methods.data.items : []).filter((m) => SESSION_METHODS.includes(m.slug))} defaultMinutes={minutes} defaultBreak={prefs.ok ? prefs.data.breakMinutes : 5}
        defaultSession={minutes <= 25 ? 25 : minutes <= 50 ? 50 : 75} lastFuzzyLine={null} initialNotes={[]} quizSlot={null} lessonData={null} plainInitial={prefs.ok ? prefs.data.plainReading : false} />
    );
  }
  if (!course || !lesson) return <StudyResolver />;
  const here = paths.lesson(course, lesson);
  const base = lessonApiPath(course, lesson);
  const res = await apiGet<LessonPayload>(base);
  // Locked (409 / 403 lesson_locked), errors and completed lessons are the reader view: the lock screen, an error, or review mode.
  if (!res.ok) return <LessonView course={course} lesson={lesson} res={res} />;
  if (res.data.progress.status === "completed" && !again) return <LessonView course={course} lesson={lesson} res={res} />;
  const data = res.data;
  const open = await openElsewhere(data.lesson.id);
  if (open) return <SessionConflict openSessionId={open.id} title={open.title} backHref={open.back} thisLabel={`${data.lesson.code ? `${data.lesson.code} ` : ""}${data.lesson.title}`} />;
  const [methods, prefs, ov, notes] = await Promise.all([
    apiGet<{ items: Method[] }>("/academy/methods"), apiGet<Prefs>("/academy/me/preferences"), apiGet<Overview>("/academy/me/overview"),
    apiGet<{ items: { id: string; text: string }[] }>(`/academy/me/lessons/${data.lesson.id}/notes`),
  ]);
  let quizSlot: React.ReactNode = null;
  if (data.assessment) {
    const a = unwrap(await apiGet<AssessmentPayload>(`${base}/assessment`), here) as AssessmentPayload;
    const h = unwrap(await apiGet<{ items: AttemptView[] }>(`${base}/assessment/attempts?limit=20`), here) as { items: AttemptView[] };
    quizSlot = <Assessment courseSlug={course} lessonSlug={lesson} data={a} history={h.items} toc={data.lesson.toc} hideHeading />;
  }
  const picked = (methods.ok ? methods.data.items : []).filter((m) => SESSION_METHODS.includes(m.slug)).sort((a, b) => SESSION_METHODS.indexOf(a.slug) - SESSION_METHODS.indexOf(b.slug));
  const minutes = prefs.ok ? prefs.data.focusMinutes : 25;
  const breakMinutes = prefs.ok ? prefs.data.breakMinutes : 5;
  // A planned session defaults to the nearest preset that fits the focus block (25 / 50 / 75).
  const session = minutes <= 25 ? 25 : minutes <= 50 ? 50 : 75;
  return (
    <SessionFlow initialStep="plan" lesson={{ id: data.lesson.id, courseSlug: course, slug: lesson, title: data.lesson.title, code: data.lesson.code, bodyHtml: data.lesson.bodyHtml, summaryHtml: data.lesson.summaryHtml, hasQuiz: !!data.assessment }}
      methods={picked} defaultMinutes={minutes} defaultBreak={breakMinutes} defaultSession={session} lastFuzzyLine={ov.ok ? ov.data.lastFuzzyLine : null} initialNotes={notes.ok ? notes.data.items : []} quizSlot={quizSlot} lessonData={data} plainInitial={prefs.ok ? prefs.data.plainReading : false} />
  );
}
