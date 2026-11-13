import type { Metadata } from "next";
import Link from "next/link";
import { apiGet } from "@/lib/api";
import { failureView } from "@/lib/page-errors";
import type { Me, PortfolioRow } from "@/lib/types";
import { PortfoliosTable } from "./portfolios-table";

export const metadata: Metadata = { title: "Portfolios" };

const TABS = [
  { key: "public", label: "Public" },
  { key: "hidden", label: "Hidden" },
] as const;

export default async function PortfoliosPage({ searchParams }: { searchParams: Promise<{ state?: string; cursor?: string }> }) {
  const q = await searchParams;
  const state = TABS.some((t) => t.key === q.state) ? q.state! : "public";
  const query = new URLSearchParams({ state, limit: "25" });
  if (q.cursor) query.set("cursor", q.cursor);
  const [res, me] = await Promise.all([apiGet<{ items: PortfolioRow[]; next_cursor: string | null }>(`/admin/academy/portfolios?${query}`), apiGet<Me>("/admin/me")]);
  const canModerate = me.ok && me.data.permissions.includes("academy.portfolios:moderate");

  return (
    <div className="flex flex-col gap-4 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-2xl font-semibold tracking-tight">Portfolios</h1>
        <p className="m-0 text-sm text-text-secondary">Public portfolios learners chose to share. Private ones are never listed. Hiding takes the page offline for review; the learner sees why.</p>
      </div>
      <nav aria-label="Portfolio state" className="flex gap-1.5">
        {TABS.map((t) => (
          <Link key={t.key} href={`/academy/portfolios?state=${t.key}`} aria-current={t.key === state ? "page" : undefined}
            className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs font-medium ${t.key === state ? "border-accent text-text-primary" : "border-border text-text-secondary hover:text-text-primary"}`}>
            {t.label}
          </Link>
        ))}
      </nav>
      {res.ok ? (
        <>
          <PortfoliosTable items={res.data.items} state={state} canModerate={canModerate} />
          {res.data.next_cursor ? <Link className="inline-flex min-h-11 items-center text-info underline" href={`/academy/portfolios?state=${state}&cursor=${res.data.next_cursor}`}>Older portfolios</Link> : null}
        </>
      ) : (
        failureView(res, "portfolios")
      )}
    </div>
  );
}
