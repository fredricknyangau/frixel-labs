import { areaHref } from "@/lib/registry";
import type { Metadata } from "next";
import Link from "next/link";
import { StatTile, StatusPill } from "@/components/ui";
import { apiGet } from "@/lib/api";
import { auditSentence } from "@/lib/audit-sentence";
import { eatShort, eatEyebrow, greeting, minutesAgo } from "@/lib/format";
import type { HomeResponse, HomeTile, Me, RegistryResponse } from "@/lib/types";

export const metadata: Metadata = { title: "Home" };

function tileProps(t: HomeTile) {
  if (t.key === "median_hours_to_decision" && t.value === 0 && t.prior === null) {
    return { value: "—", delta: "no decisions yet", series: undefined, unit: undefined };
  }
  return { value: t.value, delta: undefined, series: t.series, unit: t.unit };
}

function Chevron() {
  return (
    <svg className="w-4 h-4 text-text-meta shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export default async function HomePage() {
  const [me, home, registry] = await Promise.all([
    apiGet<Me>("/admin/me"),
    apiGet<HomeResponse>("/admin/home"),
    apiGet<RegistryResponse>("/admin/registry"),
  ]);
  if (!me.ok) return null; // the layout already handled every failure
  const firstName = me.data.user.displayName.split(" ")[0] || "there";
  const data = home.ok ? home.data : null;
  const total = data?.attention.reduce((n, a) => n + a.count, 0) ?? 0;
  const products = registry.ok ? registry.data.areas.filter((a) => a.id !== "platform") : [];

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      <div className="flex flex-col gap-1.5">
        <p className="m-0 font-mono text-[11px] uppercase tracking-[0.08em] text-text-meta">{eatEyebrow()}</p>
        <h1 className="m-0 text-[26px] font-semibold tracking-tight">{greeting()}, {firstName}.</h1>
        <p className="m-0 text-text-secondary">
          {!data
            ? "Home could not be loaded. Try again in a moment."
            : total === 0
              ? "Nothing needs you right now."
              : `${total} ${total === 1 ? "item needs" : "items need"} you, all in the Academy. Everything else is quiet.`}
        </p>
      </div>

      {data && data.attention.length > 0 ? (
        <section className="card bg-surface-0 border border-border-card rounded-[10px]" aria-labelledby="h-attn">
          <div className="flex items-center justify-between px-4 py-3.5">
            <h2 id="h-attn" className="m-0 text-[15px] font-semibold">Needs attention</h2>
            <span className="font-mono text-[11px] text-text-meta">across all products</span>
          </div>
          <ul className="m-0 p-0 list-none">
            {data.attention.map((q) => (
              <li key={q.key} className="border-t border-border-subtle">
                <Link href={q.href} className="flex items-center gap-4 px-4 py-3 hover:bg-surface-1 transition-colors">
                  <span className="font-mono text-xl font-medium min-w-8 text-warning">{q.count}</span>
                  <span className="flex flex-col flex-1 min-w-0">
                    <span className="font-medium">{q.label}</span>
                    {q.detail ? <span className="text-[12.5px] text-text-meta">{q.detail}</span> : null}
                  </span>
                  <StatusPill variant="mute" showDot={false}>Academy</StatusPill>
                  <Chevron />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data?.academy_pilot ? (
        <section className="flex flex-col gap-2.5" aria-labelledby="h-kpi">
          <div className="flex items-baseline justify-between">
            <h2 id="h-kpi" className="m-0 text-[15px] font-semibold">Academy pilot · last {data.academy_pilot.window_days} days</h2>
            <span className="font-mono text-[11px] text-text-meta">{minutesAgo(data.generated_at)}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {data.academy_pilot.tiles.map((t) => (
              <StatTile key={t.key} label={t.label} of={t.of} prior={t.prior} {...tileProps(t)} />
            ))}
          </div>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-4 items-start">
        <section className="card bg-surface-0 border border-border-card rounded-[10px] flex-1 basis-[380px] min-w-0" aria-labelledby="h-prod">
          <div className="flex items-center justify-between px-4 py-3.5">
            <h2 id="h-prod" className="m-0 text-[15px] font-semibold">Products</h2>
            <Link href="/products" className="text-[13px] text-text-secondary hover:text-text-primary underline underline-offset-2">Registry</Link>
          </div>
          <ul className="m-0 p-0 list-none">
            {products.map((p) => (
              <li key={p.id} className="border-t border-border-subtle">
                {(() => {
                  const href = areaHref(p);
                  const row = (
                    <>
                  <span className="w-7 h-7 rounded-md bg-surface-1 border border-border flex items-center justify-center font-mono text-xs font-semibold shrink-0">{p.mono}</span>
                  <span className="flex flex-col flex-1 min-w-0">
                    <span className="font-medium">{p.name}</span>
                    <span className="text-[12.5px] text-text-meta truncate">{p.summary}</span>
                  </span>
                  <StatusPill status={p.stage} />
                    </>
                  );
                  return href ? (
                    <Link href={href} className="flex items-center gap-3 px-4 py-3 hover:bg-surface-1 transition-colors">{row}</Link>
                  ) : (
                    <div className="flex items-center gap-3 px-4 py-3">{row}</div>
                  );
                })()}
              </li>
            ))}
            {products.length === 0 ? <li className="px-4 py-3 border-t border-border-subtle text-sm text-text-secondary">Products could not be loaded.</li> : null}
          </ul>
        </section>

        {data?.recent_activity ? (
          <section className="card bg-surface-0 border border-border-card rounded-[10px] flex-1 basis-[420px] min-w-0" aria-labelledby="h-act">
            <div className="flex items-center justify-between px-4 py-3.5">
              <h2 id="h-act" className="m-0 text-[15px] font-semibold">Recent activity</h2>
              <Link href="/audit" className="text-[13px] text-text-secondary hover:text-text-primary underline underline-offset-2">Audit log</Link>
            </div>
            {data.recent_activity.length === 0 ? (
              <p className="m-0 px-4 py-3 border-t border-border-subtle text-sm text-text-secondary">No activity recorded yet.</p>
            ) : (
              <ul className="m-0 p-0 list-none">
                {data.recent_activity.map((a) => (
                  <li key={a.id} className="flex gap-3 px-4 py-2.5 border-t border-border-subtle">
                    <time dateTime={a.createdAt} className="font-mono text-[11.5px] text-text-meta min-w-11 pt-0.5">{eatShort(a.createdAt)}</time>
                    <span className="flex-1 min-w-0 text-sm text-text-secondary">{auditSentence(a)}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}
