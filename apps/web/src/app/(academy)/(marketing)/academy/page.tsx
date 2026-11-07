import Link from "next/link";
import { cookies } from "next/headers";
import { Button } from "@/components/ui/button";
import { Container } from "@/components/ui/container";
import { Reveal } from "@/components/shared/motion/reveal";
import { CircledNumber, Highlight, MarginNote, NotebookPanel, StepArrow } from "@/components/notebook";
import { academyHref } from "@/config/hosts";
import { FeedbackDemo } from "@/features/academy-site/feedback-demo";
import { feedbackFor } from "@/features/academy-site/demo-feedback";
import { NbSection } from "@/features/academy-site/nb-section";
import { DIFFERENTIATORS, HERO, LOOP, PILOT, SEGMENTS, STAGES, STATUS_STRIP } from "@/features/academy-site/content";
import { QuestionFeedback } from "@/features/learn/feedback-card";
import { PathRoadmap } from "@/features/learn/roadmap/path-roadmap";
import { StateBadge } from "@/features/learn/state-badge";
import { apiGet } from "@/lib/api";
import { academyMetadata } from "@/lib/metadata";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export const dynamic = "force-dynamic"; // reads the live catalogue

type PathList = { items: { slug: string; title: string }[] };
type PathDetail = { slug: string; title: string; outcome: string; courses: { slug: string; title: string }[] };
type Course = { slug: string; title: string; syllabus: { slug: string; title: string; summary: string; lessons: { slug: string; title: string; estimatedMinutes: number; outcomes: string[]; requires: string[] }[] }[] };

export const metadata = {
  ...academyMetadata({ path: "/", title: "Frixel Academy", description: "Frixel Academy is a practical engineering learning environment: learn how to think, build, debug, and engineer. Pilot, by invitation." }),
  title: { absolute: "Frixel Academy: learn how to think, build, debug, and engineer" },
};

// Sources: docs/04-product/academy 00 §1/§3/§4/§10, 01 §3/§10, 02 §2/§10, 03 §10, 09 §2/§3.
export default async function AcademyPage() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  const paths = await apiGet<PathList>("/catalogue/paths?limit=1");
  const pathSlug = paths.ok ? paths.data.items[0]?.slug : undefined;
  const path = pathSlug ? await apiGet<PathDetail>(`/catalogue/paths/${pathSlug}`) : null;
  const courseSlug = path?.ok ? path.data.courses[0]?.slug : undefined;
  const course = courseSlug ? await apiGet<Course>(`/catalogue/courses/${courseSlug}`) : null;
  const pathHref = pathSlug ? academyHref(`/paths/${pathSlug}`) : academyHref("/#pilot-path");
  const lessons = course?.ok ? course.data.syllabus.flatMap((m) => m.lessons) : [];
  const q = PILOT.question;
  const sample = feedbackFor("a", false);

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      {/* 1. Hero */}
      <header className="border-b border-border/60">
        <Container ruled>
          <div className="px-4 py-12 sm:px-6 md:py-16 lg:px-10 lg:py-20">
            <p role="note" className="inline-flex items-center gap-2 rounded-full border border-border bg-white/[0.02] px-3 py-1 font-mono text-xs text-text-secondary">
              <span aria-hidden className="size-1.5 rounded-full bg-accent" />{STATUS_STRIP}
            </p>
            <div className="mt-8 grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:items-start">
              <Reveal onPageLoad>
                <h1 className="max-w-2xl text-h2 font-medium text-balance">
                  {HERO.title}{" "}
                  <span className="font-serif font-normal italic tracking-[-0.01em]"><Highlight>{HERO.serif}</Highlight></span>
                </h1>
                <p className="mt-8 max-w-xl text-lead text-text-secondary text-pretty">{HERO.whoFor}</p>
                <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                  <Button href={pathHref} size="lg" className="w-full sm:w-auto">Explore the pilot path</Button>
                  <Button href={academyHref("/request-access")} size="lg" variant="secondary" className="w-full sm:w-auto">Request access</Button>
                </div>
                {signedIn && <p className="mt-4 text-sm"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={academyHref("/learn")}>Continue learning</Link></p>}
              </Reveal>

              {/* The scene: real reader components, real pilot content */}
              <NotebookPanel variant="ruled" aria-label="From the pilot course (draft)" className="p-4 pl-12 sm:p-5 sm:pl-14">
                <p className="eyebrow">From the pilot course (draft)</p>
                <p className="mt-2 text-sm text-text-secondary">{PILOT.course} · {PILOT.lesson}</p>
                <div className="lesson-prose mt-4" style={{ fontSize: "0.95rem" }}>
                  <aside className="callout callout-definition"><p className="callout-title">Definition</p><p dangerouslySetInnerHTML={{ __html: PILOT.definition }} /></aside>
                </div>
                <MarginNote className="mt-4" label="Margin note">{PILOT.margin}</MarginNote>
                <ol className="mt-5 space-y-3">
                  <QuestionFeedback index={1} promptHtml={q.promptHtml} options={q.options.map((o) => ({ id: o.id, labelHtml: o.labelHtml }))} fb={sample} sectionLabel={q.sectionLabel} />
                </ol>
                {lessons.length > 0 && (
                  <ol aria-label="Mini roadmap" className="mt-5 space-y-2 border-t border-border/60 pt-4">
                    {lessons.map((l, i) => (
                      <li key={l.slug} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span><span className="font-mono text-text-secondary">{i + 1}.</span> {l.title}</span><StateBadge state={l.requires.length ? "locked" : "not_started"} /></li>
                    ))}
                  </ol>
                )}
              </NotebookPanel>
            </div>
          </div>
        </Container>
      </header>

      {/* 1b. Differentiators (docs 11 §1) */}
      <NbSection id="different" eyebrow="What is different" title={<>Study system, <Highlight>production depth</Highlight>, proof you can show.</>} reveal>
        <ul className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {DIFFERENTIATORS.map((d) => <li key={d.title}><NotebookPanel variant="grid" className="h-full p-5"><h3 className="text-lg font-medium">{d.title}</h3><p className="mt-2 text-sm text-text-secondary">{d.body}</p></NotebookPanel></li>)}
        </ul>
        <p className="mt-6 text-sm text-text-secondary">We publish real pilot numbers, and hide any figure based on fewer than 10 learners: <Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={academyHref("/outcomes")}>see the pilot outcomes</Link>.</p>
      </NbSection>

      {/* 2. Who it is for */}
      <NbSection id="who" eyebrow="Who it is for" title={<>Built for developers who <Highlight>need coherence</Highlight>, not more content.</>} reveal>
        <ul className="grid gap-4 md:grid-cols-3">
          {SEGMENTS.map((s) => (
            <li key={s.who}><NotebookPanel variant="grid" className="h-full p-5">
              <h3 className="text-lg font-medium">{s.who}</h3>
              <p className="mt-3 text-sm"><span className="font-medium">The problem: </span><span className="text-text-secondary">{s.problem}</span></p>
              <p className="mt-2 text-sm"><span className="font-medium">What helps: </span><span className="text-text-secondary">{s.solves}</span></p>
            </NotebookPanel></li>
          ))}
        </ul>
      </NbSection>

      {/* 3. How a lesson works */}
      <NbSection id="how-it-works" eyebrow="How a lesson works" title="One loop, written into every lesson." lead="Practice is part of the lesson. Reading alone is not treated as proof of understanding.">
        <ol aria-label="The learning loop" className="grid gap-x-2 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
          {LOOP.map((l, i) => (
            <li key={l.step} className="flex items-start gap-3">
              <CircledNumber n={i + 1} className="mt-0.5" />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-x-2 font-medium">{l.step}{i < LOOP.length - 1 && <StepArrow className="hidden lg:inline-block" />}{!l.live && <span className="rounded-full border border-dashed border-border px-2 py-0.5 text-xs font-normal text-text-secondary">Planned</span>}</p>
                <p className="text-sm"><span className="text-text-secondary">In the lesson: </span>{l.where}</p>
                <p className="text-sm text-text-secondary">{l.note}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="mt-6 max-w-2xl text-sm text-text-secondary">Not every lesson uses every part. Structure serves the learning outcome, and a lesson never forces a capstone task when a focused exercise teaches better.</p>
      </NbSection>

      {/* 4. Feedback that teaches */}
      <NbSection id="feedback" eyebrow="Feedback that teaches" title={<>A wrong answer is where the explanation <Highlight>starts</Highlight>.</>} lead="Feedback should identify the reasoning error, give a hint, and explain why an approach fails, instead of only saying incorrect or revealing the answer at once.">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,18rem)_minmax(0,1fr)]">
          <ol className="space-y-4">
            {[["Hint", "A diagnostic question points you back at the idea. The answer stays hidden."], ["Misconception", "The option you chose is explained: what it assumes, and why that does not hold."], ["Explanation", "After a second attempt, or when you ask, the expected answer and the reason appear, with a link to the section to re-read."]].map(([t, d], i) => (
              <li key={t} className="flex gap-3"><CircledNumber n={i + 1} /><div><p className="font-medium">{t}</p><p className="text-sm text-text-secondary">{d}</p></div></li>
            ))}
          </ol>
          <NotebookPanel variant="grid" className="p-4 sm:p-5"><FeedbackDemo /></NotebookPanel>
        </div>
      </NbSection>

      {/* 5. The pilot path */}
      <NbSection id="pilot-path" eyebrow="The pilot path" title={path?.ok ? path.data.title : "Prompt Engineering: From Prompt to Production"} lead={path?.ok ? path.data.outcome : undefined}>
        <p className="mb-6 max-w-prose text-text-secondary">Prompt engineering taught as an engineering discipline: specify, test, evaluate, harden, ship and observe, the same way Frixel builds software. You keep a versioned prompt notebook with your test results, and finish with an AI feature you can prove works.</p>
        {course?.ok ? (
          <PathRoadmap
            preview
            label="Pilot path preview"
            groups={course.data.syllabus.map((m) => ({
              id: m.slug, title: m.title, summary: m.summary,
              nodes: m.lessons.map((l) => ({ id: l.slug, title: l.title, state: l.requires.length ? "locked" as const : "not_started" as const, estimate: l.estimatedMinutes, outcomes: l.outcomes, requires: l.requires })),
            }))}
          />
        ) : <p className="text-text-secondary">The syllabus could not be loaded. Please try again shortly.</p>}
        <p className="mt-6"><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={pathHref}>See the full path page</Link></p>
      </NbSection>

      {/* 6. Build and defend */}
      <NbSection id="capstone" eyebrow="Build and defend" title="Every complete path ends with something you shipped." lead="You take a product through an iterative software-delivery process, ship a usable release, and show that you understand and can maintain what you built.">
        <ol aria-label="The eight capstone stages" className="relative grid gap-x-10 gap-y-5 md:grid-cols-2">
          {STAGES.map((s) => (
            <li key={s.stage} className="flex gap-3">
              <CircledNumber n={s.stage} />
              <div className="min-w-0"><p className="font-medium">{s.title}</p><p className="text-sm text-text-secondary">{s.work}</p><p className="mt-1 text-sm"><span className="font-medium">Evidence: </span><span className="text-text-secondary">{s.evidence}</span></p></div>
            </li>
          ))}
        </ol>
        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <NotebookPanel variant="ruled" className="p-5 pl-12"><h3 className="font-medium">The graduation principle</h3><p className="mt-2 text-sm text-text-secondary">Graduation requires evidence and a technical walkthrough, not merely a repository link or a passing quiz. You explain, debug and change your own work.</p></NotebookPanel>
          <NotebookPanel variant="ruled" className="p-5 pl-12"><h3 className="font-medium">An honest note</h3><p className="mt-2 text-sm text-text-secondary">Capstone completion does not guarantee employment, commercial success, security certification, or production readiness. The pilot capstone is reviewed by hand by the Academy team.</p></NotebookPanel>
        </div>
      </NbSection>

      {/* 7. Request access */}
      <section id="request-access" aria-labelledby="ra-h" className="scroll-mt-20">
        <Container ruled>
          <div className="px-4 py-14 sm:px-6 md:py-20 lg:px-10">
            <NotebookPanel variant="ruled" className="p-6 pl-14 sm:p-8 sm:pl-16">
              <h2 id="ra-h" className="max-w-2xl text-h3 font-medium text-balance">Ask for a place in the pilot.</h2>
              <p className="mt-3 max-w-xl text-text-secondary">Access is by invitation. A request is not an enrolment, and we do not promise a place or a date. The Academy is free during the pilot. Tell us a little about yourself and what you want to learn.</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button href={academyHref("/request-access?course=prompt-engineering")} size="lg" className="w-full sm:w-auto">Request access</Button>
                <p className="text-sm text-text-secondary">Already invited? <Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={academyHref(signedIn ? "/learn" : "/login")}>{signedIn ? "Continue learning" : "Sign in"}</Link></p>
              </div>
            </NotebookPanel>
          </div>
        </Container>
      </section>
    </main>
  );
}
