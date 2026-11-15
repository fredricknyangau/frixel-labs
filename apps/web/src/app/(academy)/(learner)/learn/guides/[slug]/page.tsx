import Link from "next/link";
import { DraftBanner } from "@/features/learn/draft-banner";
import { GuideReader } from "@/features/learn/guide-reader";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Guide } from "@/features/learn/types";
import { paths, routes } from "@/lib/routes";
import { guideApiPath } from "@/lib/api-paths";

export const dynamic = "force-dynamic";
export const metadata = { title: "Setup guide", robots: { index: false } };

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = unwrap(await apiGet<Guide>(guideApiPath(slug)), paths.guide(slug)) as Guide;
  return (
    <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href={routes.mapHref()} className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Roadmap</Link> / Setup guide</nav>
      <h1 className="fx-title mt-3">{g.title}</h1>
      <p className="mt-3 max-w-2xl text-lead text-text-secondary text-pretty">{g.summary}</p>
      <div className="mt-4"><DraftBanner reviewStatus={g.reviewStatus} /></div>
      <GuideReader guide={g} />
    </main>
  );
}
