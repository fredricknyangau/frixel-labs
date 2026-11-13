"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Alert, Button, DataTable, EntityDrawer, StatusPill, type DataTableColumn } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import { eatFull } from "@/lib/format";
import type { FeedbackItem, FeedbackStatus } from "@/lib/types";

const LABELS: Record<FeedbackStatus, string> = { new: "New", planned: "Planned", done: "Done", wont_do: "Won't do" };
const VARIANT = { new: "warn", planned: "info", done: "ok", wont_do: "mute" } as const;

export function FeedbackTable({ items, status, canTriage }: { items: FeedbackItem[]; status: string; canTriage: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState<FeedbackItem | null>(null);
  const [next, setNext] = useState<FeedbackStatus>("new");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function show(item: FeedbackItem) {
    setOpen(item);
    setNext(item.status);
    setNote(item.staff_note);
    setError(null);
  }

  async function save() {
    if (!open) return;
    setBusy(true);
    setError(null);
    const res = await apiSend("POST", `/admin/academy/feedback/${open.id}/triage`, { status: next, note });
    setBusy(false);
    if (!res.ok) return setError(res.status === 404 ? "This feedback no longer exists. Reload the page." : (res.message ?? "That did not work."));
    toast("Feedback updated.", "ok");
    setOpen(null);
    router.refresh();
  }

  const columns: DataTableColumn<FeedbackItem>[] = [
    {
      key: "text",
      header: "Feedback",
      render: (f) => (
        <button type="button" onClick={() => show(f)} className="block min-h-6 max-w-xl text-left text-sm underline decoration-border underline-offset-2 hover:decoration-accent">
          {f.text.length > 140 ? `${f.text.slice(0, 139)}…` : f.text}
        </button>
      ),
    },
    { key: "learner", header: "From", render: (f) => (<div><div>{f.learner.display_name}</div><div className="break-all text-xs text-text-secondary">{f.learner.email_masked}</div></div>) },
    { key: "page", header: "Page", render: (f) => <span className="font-mono text-xs">{f.page || "—"}</span> },
    { key: "status", header: "Status", render: (f) => <StatusPill variant={VARIANT[f.status]}>{LABELS[f.status]}</StatusPill> },
    { key: "when", header: "Sent (EAT)", render: (f) => <span className="text-xs">{eatFull(f.created_at)}</span> },
  ];

  return (
    <>
      <DataTable
        caption="Learner feedback"
        columns={columns}
        data={items}
        keyExtractor={(f) => f.id}
        emptyTitle={status === "new" ? "Nothing new" : "Nothing here"}
        emptyDescription={status === "new" ? "Every note has been triaged." : "No feedback has this status."}
        emptyPill={{ label: status === "new" ? "Done" : "Empty", variant: status === "new" ? "ok" : "mute" }}
      />
      <EntityDrawer
        open={open !== null}
        onClose={() => setOpen(null)}
        eyebrow="Feedback"
        title={open ? `From ${open.learner.display_name}` : "Feedback"}
        subtitle={open ? `${open.learner.email_masked} · ${eatFull(open.created_at)} EAT` : undefined}
        badge={open ? <StatusPill variant={VARIANT[open.status]}>{LABELS[open.status]}</StatusPill> : undefined}
        footer={canTriage ? <><Button variant="secondary" onClick={() => setOpen(null)}>Cancel</Button><Button onClick={save} disabled={busy}>{busy ? "Saving…" : "Save"}</Button></> : undefined}
      >
        {open ? (
          <div className="flex flex-col gap-4">
            <p className="m-0 whitespace-pre-wrap text-sm">{open.text}</p>
            {open.page ? <p className="m-0 font-mono text-xs text-text-secondary">Sent from {open.page}</p> : null}
            {canTriage ? (
              <>
                <div className="space-y-1.5">
                  <label htmlFor="triage-status" className="block text-xs font-medium text-text-secondary">Status</label>
                  <select id="triage-status" value={next} onChange={(e) => setNext(e.target.value as FeedbackStatus)} className="block min-h-[34px] w-full rounded-md border border-border bg-surface-1 px-3 text-sm">
                    {(Object.keys(LABELS) as FeedbackStatus[]).map((s) => <option key={s} value={s}>{LABELS[s]}</option>)}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="triage-note" className="block text-xs font-medium text-text-secondary">Note for staff (optional, max 1,000 characters)</label>
                  <textarea id="triage-note" value={note} maxLength={1000} rows={4} onChange={(e) => setNote(e.target.value)} className="block w-full rounded-md border border-border bg-[#0A0A0A] px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-accent" />
                </div>
                {error ? <Alert>{error}</Alert> : null}
              </>
            ) : (
              <p className="m-0 text-xs text-text-secondary">You can read feedback but not triage it.</p>
            )}
            {open.staff_note && !canTriage ? <p className="m-0 text-sm">Staff note: {open.staff_note}</p> : null}
          </div>
        ) : null}
      </EntityDrawer>
    </>
  );
}
