import Link from "next/link";
import { cookies } from "next/headers";
import { academyHref } from "@/config/hosts";
import { AccessRequestForm } from "@/features/study/access-request-form";
import { apiGet } from "@/lib/api";
import { academyMetadata } from "@/lib/metadata";
import { SESSION_COOKIE } from "@/lib/session-cookie";

export const dynamic = "force-dynamic"; // reads the live catalogue

export const metadata = {
  ...academyMetadata({ path: "/", title: "Frixel Academy", description: "A free pilot: learn prompt engineering the way engineers learn, one focused session at a time." }),
  title: { absolute: "Frixel Academy: learn prompt engineering, one focused session at a time" },
};

type PathDetail = { courses: { slug: string; title: string }[] };
type Course = { syllabus: { slug: string; title: string; summary: string }[] };

const mono = "font-mono text-xs tracking-[0.12em]";
const wrap = "mx-auto w-full max-w-[1200px] px-6";
const hand = { fontFamily: "var(--font-caveat), cursive" } as const;
const LOOP = [
  ["1 / PLAN", "Set one goal", "Pick the lesson, the block length and how you'll study it today: read and annotate, listen with read-aloud, or try the exercise first."],
  ["2 / FOCUS", "Work in a timed block", "A Pomodoro timer runs beside the lesson. Read aloud, write in the margin, open the three-line summary when you need it."],
  ["3 / CHECK", "Answer before you're told", "End-of-lesson questions. A wrong answer gets a hint first, so you get a second attempt before the explanation."],
  ["4 / REFLECT", "Write the journal line", "What clicked, what's still fuzzy, what the next session starts with. The next plan step opens with it."],
] as const;
const TOOLS = [
  ["Read aloud", "Listen to any lesson. It uses your browser's built-in voice, so it works with earphones.", true],
  ["Lesson summaries", "Three short lines per lesson, written by us, for review before a quiz.", true],
  ["Hint-first answers", "A wrong answer earns a nudge, not the solution. Scoring happens on the server.", true],
  ["Learning-method trial", "Try reading, listening and practice-first across sessions, then compare your own quiz results.", true],
  ["Roadmap", "See where a lesson sits in the whole path, and what it unlocks next.", true],
  ["Review queue", "Questions you miss come back a couple of days later, so they stick instead of fading.", true],
  ["Margin notes", "Write notes beside the lesson in your own words. They stay with the lesson.", true],
  ["AI study partner", "Ask questions about the lesson you're on. Not in the pilot yet; we'll add it once we can evaluate its answers.", false],
] as const;
const FAQ = [
  ["Is it really free?", "Yes, during the pilot. We don't ask for payment details, and nothing renews into a paid plan."],
  ["Do I need to know how to code?", "No. Module 00 sets up your workbench from zero. Later modules use a little JSON and a test set; we teach both when you get there."],
  ["Can I study on my phone?", "Yes. Every session works on a phone, and read aloud lets you listen with earphones. Some exercises are easier on a laptop."],
  ["How much time does it take?", "You work in 25- or 50-minute sessions and set your own weekly goal. You go at your own pace."],
  ["Is there an AI tutor?", "Not yet. An AI study partner is planned, but we won't add it until we can test that its answers are right."],
] as const;

/** Landing page (Main board). Module list comes from the live catalogue; everything else is copy. */
export default async function AcademyPage() {
  const signedIn = (await cookies()).has(SESSION_COOKIE);
  const path = await apiGet<PathDetail>("/catalogue/paths/prompt-engineering");
  const courseSlug = path.ok ? path.data.courses[0]?.slug : undefined;
  const course = courseSlug ? await apiGet<Course>(`/catalogue/courses/${courseSlug}`) : null;
  const modules = course?.ok ? course.data.syllabus : [];
  const cta = "inline-flex min-h-12 items-center rounded-md bg-accent px-[22px] py-3.5 font-semibold text-canvas no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

  return (
    <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
      <section id="top" className="border-b border-[#1F1F1F]">
        <div className={`${wrap} flex flex-wrap items-center gap-14 pb-24 pt-20`}>
          <div className="flex min-w-0 flex-[1_1_460px] flex-col gap-7">
            <p className={`${mono} text-accent`}>PILOT · PROMPT ENGINEERING · FREE</p>
            <h1 className="text-[clamp(2.25rem,4vw+1rem,3.5rem)] font-semibold leading-[1.06] tracking-[-0.03em]">Learn prompt engineering the way engineers learn.<br /><span className="font-serif font-normal italic text-accent">One focused session at a time.</span></h1>
            <p className="max-w-[540px] text-lg leading-relaxed text-[#A3A3A3]">A structured path from how a model reads text to prompts you can test, version and ship. Every session runs the same loop: plan it, focus on it, check yourself, write down what stuck.</p>
            <div className="flex flex-wrap gap-3">
              <Link href={academyHref("/request-access")} className={cta}>Request pilot access</Link>
              <Link href="/#how-it-works" className="inline-flex min-h-12 items-center rounded-md border border-neutral-4 px-[22px] font-medium no-underline hover:border-text-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">See how a session works →</Link>
            </div>
            <p className="font-mono text-xs text-[#8A8A8A]">Free during the pilot · No payment details needed · Works on a phone</p>
            {signedIn && <p><Link className="inline-flex min-h-11 items-center underline underline-offset-4" href={academyHref("/learn")}>Continue learning</Link></p>}
          </div>
          <div className="min-w-0 flex-[1_1_420px]" role="img" aria-label="Example of a study session: a notebook page on writing instructions a model can't misread, with the four steps Plan, Focus, Check, Reflect">
            <div className="rounded-xl border border-border bg-[#0A0A0A] p-3.5">
              <div className="flex items-center justify-between px-1.5 pb-3 pt-1 font-mono text-[0.6875rem] text-[#8A8A8A]"><span>EXAMPLE SESSION</span><span className="text-accent">● FOCUS</span></div>
              <div className="relative rounded-md bg-[#F3EFE4] py-7 pl-16 pr-7 leading-8 text-[#1C1B19]" style={{ backgroundImage: "repeating-linear-gradient(to bottom, transparent 0, transparent 31px, #DCD5C4 31px, #DCD5C4 32px)" }}>
                <div aria-hidden="true" className="absolute inset-y-0 left-11 w-px bg-[#D9A6A0]" />
                <div className="text-3xl font-bold" style={hand}>Instructions a model can&rsquo;t misread</div>
                <div className="text-[0.9375rem]">Vague: <span className="font-mono text-[0.8125rem]">&ldquo;Summarise this briefly.&rdquo;</span></div>
                <div className="text-[0.9375rem]">Testable: <span className="bg-accent px-1 py-0.5 font-mono text-[0.8125rem]">&ldquo;≤ 3 bullets, ≤ 15 words each.&rdquo;</span></div>
                <div className="text-[1.375rem] text-[#5A564D]" style={hand}>→ if you can&rsquo;t check it, the model can&rsquo;t either</div>
              </div>
              <div aria-hidden="true" className="flex flex-wrap gap-2 pt-3">{["Plan ✓", "Focus", "Check", "Reflect"].map((s, i) => <span key={s} className={`rounded-full border px-3 py-1.5 text-xs ${i === 1 ? "border-accent text-accent" : "border-border text-[#A3A3A3]"}`}>{s}</span>)}</div>
            </div>
          </div>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 border-b border-[#1F1F1F]">
        <div className={`${wrap} flex flex-col gap-10 py-20`}>
          <div className="flex max-w-[640px] flex-col gap-3.5">
            <p className={`${mono} text-[#8A8A8A]`}>01 · THE SESSION LOOP</p>
            <h2 className="text-4xl font-semibold tracking-tight">Every session has the same four steps.</h2>
            <p className="leading-relaxed text-[#A3A3A3]">Reading a lesson is not the same as learning it. The loop makes you decide what you&rsquo;re after, work without switching tabs, prove it to yourself, and leave a note for the next session.</p>
          </div>
          <ol className="grid grid-cols-[repeat(auto-fit,minmax(240px,1fr))] gap-px overflow-hidden rounded-[10px] border border-[#1F1F1F] bg-[#1F1F1F]">
            {LOOP.map(([k, h, t]) => <li key={k} className="flex flex-col gap-3 bg-black p-7"><span className="font-mono text-[0.8125rem] text-accent">{k}</span><span className="text-lg font-semibold">{h}</span><p className="text-sm leading-relaxed text-[#A3A3A3]">{t}</p></li>)}
          </ol>
        </div>
      </section>

      <section id="pilot-path" className="scroll-mt-20 border-b border-[#1F1F1F]">
        <div className={`${wrap} flex flex-wrap gap-14 py-20`}>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5">
            <p className={`${mono} text-[#8A8A8A]`}>02 · PILOT PATH</p>
            <h2 className="text-4xl font-semibold tracking-tight">Prompt engineering, <span className="font-serif font-normal italic">as an engineering discipline.</span></h2>
            <p className="leading-relaxed text-[#A3A3A3]">Not a list of magic phrases. You learn to write prompts with contracts, test them against cases, and treat them like code that ships.</p>
            <p className="text-sm leading-relaxed text-[#8A8A8A]">Starts with a short setup intro for anyone who has never opened a terminal or an API playground.</p>
            <Link href={academyHref("/paths/prompt-engineering")} className="inline-flex min-h-11 items-center text-sm font-medium">See the full path →</Link>
          </div>
          <ol className="min-w-0 flex-[2_1_560px] border-t border-[#1F1F1F]">
            {modules.length === 0 && <li className="py-5 text-[#A3A3A3]">The syllabus could not be loaded. Please try again shortly.</li>}
            {modules.map((m) => {
              const n = /^(\d{1,2})-/.exec(m.slug)?.[1];
              return (
                <li key={m.slug} className="flex flex-wrap gap-6 border-b border-[#1F1F1F] py-5">
                  <span className="w-10 font-mono text-[0.8125rem] text-[#8A8A8A]">{n ?? ""}</span>
                  <div className="flex flex-[1_1_300px] flex-col gap-1"><span className="font-semibold">{m.title}</span><span className="text-sm text-[#A3A3A3]">{m.summary}</span></div>
                </li>
              );
            })}
            {modules.length > 0 && (
              <li className="flex flex-wrap gap-6 border-b border-[#1F1F1F] py-5">
                <span className="w-10 font-mono text-[0.8125rem] text-accent">CAP</span>
                <div className="flex flex-[1_1_300px] flex-col gap-1"><span className="font-semibold">Capstone: a member-support assistant</span><span className="text-sm text-[#A3A3A3]">Design, test and document the prompts for a fictional SACCO&rsquo;s member help desk, reviewed by a Frixel engineer.</span></div>
              </li>
            )}
          </ol>
        </div>
      </section>

      <section className="border-b border-[#1F1F1F]" aria-labelledby="tools-h">
        <div className={`${wrap} flex flex-col gap-10 py-20`}>
          <div className="flex max-w-[640px] flex-col gap-3.5"><p className={`${mono} text-[#8A8A8A]`}>03 · IN THE NOTEBOOK</p><h2 id="tools-h" className="text-4xl font-semibold tracking-tight">Study tools, not distractions.</h2></div>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(260px,1fr))] gap-4">
            {TOOLS.map(([name, text, live]) => (
              <li key={name} className={`flex flex-col gap-2.5 rounded-[10px] p-6 ${live ? "border border-[#1F1F1F]" : "border border-dashed border-[#6B6B6B]"}`}>
                <div className="flex items-center justify-between"><span className="font-semibold">{name}</span><span className={`font-mono text-[0.6875rem] ${live ? "text-accent" : "text-[#B5B5B5]"}`}>{live ? "PILOT" : "PLANNED"}</span></div>
                <p className="text-sm leading-relaxed text-[#A3A3A3]">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="access" className="scroll-mt-20 border-b border-[#1F1F1F]">
        <div className={`${wrap} flex flex-wrap gap-14 py-20`}>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-4">
            <p className={`${mono} text-[#8A8A8A]`}>04 · THE PILOT</p>
            <h2 className="text-4xl font-semibold tracking-tight">Free during the pilot.</h2>
            <p className="leading-relaxed text-[#A3A3A3]">We&rsquo;re running a small first group to find out what works. No fees and no payment details. In return we ask for honest feedback.</p>
            <ul className="flex flex-col gap-2.5 text-sm text-[#A3A3A3]">
              <li>— We&rsquo;ll publish outcomes only when there are real ones.</li>
              <li>— Your form answers are used to plan the pilot, nothing else.</li>
              <li>— A request is not an enrolment. We&rsquo;ll email you if there is a place.</li>
            </ul>
          </div>
          <div className="min-w-0 flex-[1_1_460px]"><AccessRequestForm course="prompt-engineering" privacyHref={academyHref("/privacy")} /></div>
        </div>
      </section>

      <section id="faq" aria-labelledby="faq-h" className="scroll-mt-20 border-b border-[#1F1F1F]">
        <div className={`${wrap} flex flex-wrap gap-14 py-20`}>
          <div className="flex min-w-0 flex-[1_1_320px] flex-col gap-3.5"><p className={`${mono} text-[#8A8A8A]`}>05 · QUESTIONS</p><h2 id="faq-h" className="text-4xl font-semibold tracking-tight">Before you sign up.</h2></div>
          <div className="min-w-0 flex-[2_1_560px] border-t border-border">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group border-b border-border">
                <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-5 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden">{q}<span aria-hidden="true" className="text-xl text-accent transition-transform group-open:rotate-45">+</span></summary>
                <p className="pb-5 text-[0.9375rem] leading-relaxed text-[#B5B5B5]">{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
