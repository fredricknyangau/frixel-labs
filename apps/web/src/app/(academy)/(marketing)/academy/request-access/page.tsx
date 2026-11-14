import { academyHref } from "@/config/hosts";
import { AccessRequestForm } from "@/features/study/access-request-form";
import { academyMetadata } from "@/lib/metadata";

export const metadata = academyMetadata({
  path: "/request-access",
  title: "Request pilot access",
  description: "Ask for a place in the Frixel Academy pilot. Free during the pilot; access is by invitation.",
});

export default async function RequestAccessPage({ searchParams }: { searchParams: Promise<{ course?: string | string[] }> }) {
  const raw = (await searchParams).course;
  // Only a plain slug is accepted for preselection; anything else is ignored.
  const course = typeof raw === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(raw) ? raw : "build-with-ai-ship-it-properly";
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto w-full max-w-[1200px] flex-1 px-6 py-16 focus:outline-none">
      <div className="mb-8 flex max-w-xl flex-col gap-3.5">
        <p className="font-mono text-xs tracking-[0.12em] text-[#8A8A8A]">THE PILOT</p>
        <h1 className="text-4xl font-semibold tracking-tight">Request pilot access</h1>
        <p className="leading-relaxed text-[#A3A3A3]">Access is by invitation. A request is not an enrolment, and we do not promise a place or a date. The Academy is free during the pilot.</p>
      </div>
      <div className="max-w-[640px]"><AccessRequestForm course={course} privacyHref={academyHref("/privacy")} /></div>
    </main>
  );
}
