import type { Metadata } from "next";
import Link from "next/link";
import { StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { eatDateTime } from "@/lib/format";
import type { FunnelResponse, HomeResponse, Me, OutcomesPreview } from "@/lib/types";
import { OutcomesPanel } from "./outcomes-panel";

export const metadata: Metadata = { title: "Academy" };

export default async function AcademyOverviewPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab: tabParam } = await searchParams;
  const [me, home, funnel] = await Promise.all([
    apiGet<Me>("/admin/me"),
    apiGet<HomeResponse>("/admin/home"),
    apiGet<FunnelResponse>("/admin/academy/funnel"),
  ]);
  if (!me.ok) return null;
  const canOutcomes = me.data.permissions.includes("academy.insights:read");
  const tab = tabParam === "outcomes" && canOutcomes ? "outcomes" : "overview";
  const outcomes = tab === "outcomes" ? await apiGet<OutcomesPreview>("/admin/academy/outcomes-preview") : null;

  const attention = (key: string) => home.ok ? home.data.attention.find((a) => a.key === key) : undefined;
  const requests = home.ok ? home.data.badges.pending_requests : null;
  const submissions = home.ok ? home.data.badges.submissions_awaiting : null;
  const canInvites = me.data.permissions.includes("academy.invites:read");
  const invitesExpiring = attention("invites_expiring_24h");

  const queues: Array<{ key: string; count: number; label: string; detail: string | null; href: string }> = [];
  if (requests !== null) queues.push({ key: "requests", count: requests, label: "Access requests waiting", detail: attention("pending_requests")?.detail ?? null, href: "/academy/requests" });
  if (submissions !== null) queues.push({ key: "submissions", count: submissions, label: "Submissions awaiting review", detail: attention("submissions_awaiting")?.detail ?? null, href: "/academy/submissions" });
  if (canInvites && home.ok) queues.push({ key: "invites", count: invitesExpiring?.count ?? 0, label: "Invites expiring within 24 hours", detail: invitesExpiring?.detail ?? null, href: "/academy/invites" });

  const steps = funnel.ok ? funnel.data.steps : [];
  const top = steps[0]?.count ?? 0;

  return (
    <div className="flex flex-col gap-6 max-w-6xl w-full mx-auto">
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-3">
          <h1 className="m-0 text-2xl font-semibold tracking-tight text-text-primary">Academy overview</h1>
          <StatusPill status="pilot">Pilot</StatusPill>
        </div>
        <p className="m-0 text-sm text-text-secondary">
          Invite-only developer academy: applications, invites and learner progress.
        </p>
      </div>

      {canOutcomes ? (
        <nav aria-label="Academy overview tabs" className="flex gap-6 border-b border-border-card text-sm">
          {([["overview", "Overview"], ["outcomes", "Outcomes"]] as const).map(([key, label]) => (
            <Link key={key} href={key === "overview" ? "/academy" : "/academy?tab=outcomes"} aria-current={tab === key ? "page" : undefined}
              className={`-mb-px border-b-2 pb-2.5 font-medium ${tab === key ? "border-accent text-text-primary" : "border-transparent text-text-secondary hover:text-text-primary"}`}>
              {label}
            </Link>
          ))}
        </nav>
      ) : null}

      {tab === "outcomes" ? (
        outcomes && outcomes.ok ? <OutcomesPanel data={outcomes.data} /> : <p className="text-sm text-text-secondary m-0">Outcomes could not be loaded.</p>
      ) : null}

      {tab === "outcomes" ? null : <>
      {queues.length > 0 ? (
        <section aria-labelledby="h-queues" className="flex flex-col gap-2.5">
          <h2 id="h-queues" className="m-0 text-[15px] font-semibold">Queues</h2>
          <ul className="m-0 p-0 list-none grid grid-cols-1 md:grid-cols-3 gap-3">
            {queues.map((q) => (
              <li key={q.key}>
                <Link href={q.href} className="card flex flex-col gap-1.5 p-4 bg-surface-0 border border-border-card rounded-[10px] hover:border-neutral-4 transition-colors h-full">
                  <span className="font-mono text-[26px] font-medium leading-none">{q.count}</span>
                  <span className="font-medium">{q.label}</span>
                  <span className="text-[12.5px] text-text-meta">{q.count === 0 ? "Nothing waiting." : q.detail ?? " "}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {funnel.ok ? (
        <section className="card bg-surface-0 border border-border-card rounded-[10px] p-4 flex flex-col gap-3" aria-labelledby="h-fun">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="h-fun" className="m-0 text-[15px] font-semibold">Pilot funnel</h2>
            <span className="font-mono text-[11px] text-text-meta">requests since {eatDateTime(funnel.data.since)}</span>
          </div>
          {top === 0 ? (
            <p className="m-0 text-sm text-text-secondary">No access requests in this window yet.</p>
          ) : (
            <ol className="m-0 p-0 list-none flex flex-col gap-2.5">
              {steps.map((s) => {
                const pct = Math.round((s.count / top) * 100);
                return (
                  <li key={s.key} className="grid grid-cols-[minmax(0,160px)_1fr_auto] items-center gap-3 text-sm">
                    <span className="text-text-secondary">{s.label}</span>
                    <span className="h-2 rounded-full bg-surface-2 overflow-hidden" role="presentation">
                      <span className="block h-full bg-text-secondary" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="font-mono text-[12.5px] text-text-primary text-right min-w-16">{s.count} · {pct}%</span>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      ) : funnel.status === 403 ? null : (
        <p className="text-sm text-text-secondary m-0">The funnel could not be loaded.</p>
      )}
      </>}
    </div>
  );
}
