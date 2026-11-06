import Link from "next/link";
import { DraftBanner } from "@/features/learn/draft-banner";
import { GuideReader } from "@/features/learn/guide-reader";
import { unwrap, apiGet } from "@/features/learn/session";
import type { Guide } from "@/features/learn/types";

export const dynamic = "force-dynamic";
export const metadata = { title: "Setup guide", robots: { index: false } };

export default async function GuidePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const g = unwrap(await apiGet<Guide>(`/learn/guides/${encodeURIComponent(slug)}`), `/learn/guides/${slug}`) as Guide;
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-4xl flex-1 py-8 focus:outline-none md:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-text-secondary"><Link href="/learn" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Dashboard</Link> / Setup guide</nav>
      <h1 className="mt-3 text-h2 font-medium text-balance">{g.title}</h1>
      <p className="mt-3 max-w-2xl text-lead text-text-secondary text-pretty">{g.summary}</p>
      <div className="mt-4"><DraftBanner reviewStatus={g.reviewStatus} /></div>
      <GuideReader guide={g} />
    </main>
  );
}
