import { StartHere } from "@/features/study/start-here";
import { GuideReader } from "@/features/learn/guide-reader";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Guide } from "@/features/learn/types";
import { paths } from "@/lib/routes";
import { guideApiPath } from "@/lib/api-paths";

export const metadata = { title: "Start here", robots: { index: false } };
export const dynamic = "force-dynamic";
// The pilot's first-machine guide (content/academy/guides). Linked from the first lesson's prerequisites.
const GUIDE = "postgresql-nodejs-ubuntu-24-04";

export default async function Start() {
  const [g, s] = await Promise.all([apiGet<Guide>(guideApiPath(GUIDE)), apiGet<{ done: string[] }>("/academy/me/setup-progress")]);
  const progress = unwrap(s, paths.start()) as { done: string[] };
  const guide = g.ok ? g.data : null; // not enrolled in a course that links it => 404: show an honest message
  const steps = (guide?.toc ?? []).filter((t) => /^step \d+/i.test(t.text));
  return (
    <main id="main-content" tabIndex={-1} className="fx-page">
      {guide && steps.length > 0 ? (
        <>
          <StartHere guideSlug={GUIDE} steps={steps} done={progress.done} verifiedOn={guide.platforms.filter((p) => p.verified).map((p) => p.label)} />
          <div className="mt-10"><GuideReader guide={guide} /></div>
        </>
      ) : <p className="max-w-prose text-text-secondary">The setup guide is not available to your account yet. Ask the Academy team to give you access to a course.</p>}
    </main>
  );
}
