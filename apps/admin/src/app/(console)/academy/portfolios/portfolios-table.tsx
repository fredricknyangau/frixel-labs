"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Button, ConfirmDialog, DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import { eatFull } from "@/lib/format";
import type { PortfolioRow } from "@/lib/types";

export function PortfoliosTable({ items, state, canModerate }: { items: PortfolioRow[]; state: string; canModerate: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [target, setTarget] = useState<{ row: PortfolioRow; action: "hide" | "unhide" } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const columns: DataTableColumn<PortfolioRow>[] = [
    {
      key: "portfolio",
      header: "Portfolio",
      render: (p) => (
        <div>
          <a href={p.public_url} target="_blank" rel="noopener noreferrer" className="font-medium underline decoration-border underline-offset-2 hover:decoration-accent">
            {p.headline || p.slug}<span className="sr-only"> (opens the public page in a new tab)</span>
          </a>
          <div className="font-mono text-xs text-text-secondary">{p.slug} · {p.item_count} {p.item_count === 1 ? "item" : "items"}</div>
        </div>
      ),
    },
    { key: "learner", header: "Learner", render: (p) => (<div><div>{p.learner.display_name}</div><div className="break-all text-xs text-text-secondary">{p.learner.email_masked}</div></div>) },
    {
      key: "state",
      header: "State",
      render: (p) => (p.hidden_at ? (<div><StatusPill variant="bad">hidden</StatusPill><div className="mt-1 max-w-xs text-xs text-text-secondary">{p.hidden_reason}</div></div>) : <StatusPill variant="ok">public</StatusPill>),
    },
    { key: "consent", header: "Consented (EAT)", render: (p) => <span className="text-xs">{p.consented_at ? eatFull(p.consented_at) : "—"}</span> },
    ...(canModerate
      ? [{
          key: "actions",
          header: <span className="sr-only">Actions</span>,
          render: (p: PortfolioRow) => (
            <Button variant={p.hidden_at ? "secondary" : "danger"} onClick={() => { setError(null); setTarget({ row: p, action: p.hidden_at ? "unhide" : "hide" }); }} aria-label={`${p.hidden_at ? "Unhide" : "Hide for review"}: ${p.learner.display_name}`}>
              {p.hidden_at ? "Unhide…" : "Hide for review…"}
            </Button>
          ),
        }]
      : []),
  ];

  return (
    <>
      <DataTable
        caption="Portfolios"
        columns={columns}
        data={items}
        keyExtractor={(p) => p.id}
        emptyTitle={state === "hidden" ? "Nothing hidden" : "No public portfolios"}
        emptyDescription={state === "hidden" ? "Portfolios hidden for review appear here." : "A portfolio appears once a learner consents to share it."}
        emptyPill={{ label: "Empty", variant: "mute" }}
      />
      <ConfirmDialog
        open={target !== null}
        level={2}
        onClose={() => setTarget(null)}
        title={target?.action === "hide" ? `Hide ${target.row.learner.display_name}'s portfolio for review` : `Unhide ${target?.row.learner.display_name ?? ""}'s portfolio`}
        description={target?.action === "hide" ? "The public page answers 'not found' straight away. The learner sees your reason in their own portfolio settings and keeps their consent." : "The public page goes back online if the learner still consents. The reason is recorded."}
        confirmLabel={target?.action === "hide" ? "Hide for review" : "Unhide"}
        confirmTone={target?.action === "hide" ? "danger" : "primary"}
        error={error}
        onConfirm={async (reason) => {
          if (!target) return;
          const res = await apiSend("POST", `/admin/academy/portfolios/${target.row.id}/${target.action}`, { reason });
          if (!res.ok) return setError(res.status === 409 ? "This portfolio changed since you loaded the page. Reload and try again." : (res.message ?? "That did not work."));
          toast(target.action === "hide" ? "Portfolio hidden." : "Portfolio unhidden.", "ok");
          setTarget(null);
          router.refresh();
        }}
      />
    </>
  );
}
