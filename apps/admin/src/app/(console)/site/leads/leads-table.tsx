"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useToast } from "@/components/toast";
import { Alert, Button, ConfirmDialog, DataTable, EntityDrawer, Select, StatusPill, type DataTableColumn, type PillVariant } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import { eatDateTime } from "@/lib/format";
import type { LeadDetail, LeadRow, LeadStatus } from "@/lib/types";

const STAGE: Record<string, string> = { exploring: "Just exploring an idea", planning: "Planning or designing", building: "Building it now", production: "Running in production", not_sure: "Not sure" };
const STATUS_LABEL: Record<LeadStatus, string> = { new: "New", contacted: "Contacted", closed: "Closed" };
const VARIANT: Record<LeadStatus, PillVariant> = { new: "warn", contacted: "info", closed: "mute" };

export function LeadsTable({ items, detail, canWrite, filtered }: { items: LeadRow[]; detail: LeadDetail | null; canWrite: boolean; filtered: boolean }) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = useToast();
  // The page keys this component by lead and update time, so these start fresh whenever another lead opens or one is saved.
  const [status, setStatus] = useState<LeadStatus>(detail?.status ?? "new");
  const [note, setNote] = useState(detail?.staff_note ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null); // the revealed address lives in memory only
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // A revealed address is dropped after 30 s.
  useEffect(() => {
    if (!email) return;
    const timer = window.setTimeout(() => setEmail(null), 30_000);
    return () => window.clearTimeout(timer);
  }, [email]);

  function open(id: string | null) {
    const next = new URLSearchParams(search.toString());
    if (id) next.set("id", id);
    else next.delete("id");
    router.replace(`${pathname}?${next}`, { scroll: false });
  }

  async function save() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    const res = await apiSend("POST", `/admin/site/leads/${detail.id}/status`, { status, note });
    setBusy(false);
    if (!res.ok) return setError(res.status === 404 ? "This lead no longer exists. Reload the page." : (res.message ?? "That did not work."));
    toast("Lead updated.", "ok");
    router.refresh();
  }

  /** Audited reveal (site.lead.email_revealed), then opens the visitor's mail app addressed to them. */
  async function reply() {
    if (!detail) return;
    setBusy(true);
    setError(null);
    const res = await apiSend<{ email: string }>("POST", `/admin/site/leads/${detail.id}/reveal`, {});
    setBusy(false);
    if (!res.ok) return setError(res.status === 429 ? "Too many reveals, try again later." : res.status === 403 ? "You cannot reveal addresses." : "The address could not be revealed.");
    setEmail(res.data.email);
    const subject = encodeURIComponent("Re: your enquiry to Frixel Labs");
    window.location.href = `mailto:${encodeURIComponent(res.data.email).replace("%40", "@")}?subject=${subject}`;
  }

  async function remove(reason: string) {
    if (!detail) return;
    setBusy(true);
    setDeleteError(null);
    const res = await apiSend("POST", `/admin/site/leads/${detail.id}/delete`, { reason });
    setBusy(false);
    if (!res.ok) return setDeleteError(res.message ?? "The lead could not be deleted.");
    setConfirmDelete(false);
    toast("Lead deleted.", "ok");
    open(null);
    router.refresh();
  }

  const columns: DataTableColumn<LeadRow>[] = [
    { key: "createdAt", header: "Received (EAT)", render: (l) => <span className="font-mono text-xs">{eatDateTime(l.createdAt)}</span> },
    {
      key: "name",
      header: "Sender",
      render: (l) => (
        <button type="button" onClick={() => open(l.id)} className="text-left hover:underline">
          <span className="sr-only">Open enquiry from </span>
          <span className="block">{l.name}</span>
          <span className="block break-all text-xs text-text-secondary">{l.email_masked}</span>
        </button>
      ),
    },
    { key: "organisation", header: "Organisation", render: (l) => l.organisation ?? <span className="text-text-meta">none</span> },
    { key: "stage", header: "Stage", render: (l) => STAGE[l.stage] ?? l.stage },
    { key: "status", header: "Status", render: (l) => <StatusPill variant={VARIANT[l.status]} label={STATUS_LABEL[l.status]} /> },
  ];

  return (
    <>
      <DataTable
        caption="Website leads"
        columns={columns}
        data={items}
        keyExtractor={(l) => l.id}
        emptyTitle={filtered ? "Nothing here" : "No new leads"}
        emptyDescription="Enquiries from the contact form appear here."
        hasActiveFilters={filtered}
        onClearFilters={() => router.push(pathname)}
      />
      <EntityDrawer
        open={detail !== null}
        onClose={() => open(null)}
        eyebrow="Website enquiry"
        title={detail?.name ?? ""}
        badge={detail ? <StatusPill variant={VARIANT[detail.status]} label={STATUS_LABEL[detail.status]} /> : undefined}
        footer={
          detail && canWrite ? (
            <>
              <Button variant="secondary" onClick={() => { setDeleteError(null); setConfirmDelete(true); }}>Delete…</Button>
              <Button variant="secondary" disabled={busy} onClick={reply}>Reply by email · logged</Button>
              <Button disabled={busy} onClick={save}>Save</Button>
            </>
          ) : undefined
        }
      >
        {detail ? (
          <>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-text-secondary">Email</dt>
              <dd><span className="break-all font-mono text-[13px]" data-testid="email-value">{email ?? detail.email_masked}</span>{email ? <span className="ml-2 text-xs text-text-meta">Hidden again in 30 s</span> : null}</dd>
              <dt className="text-text-secondary">Organisation</dt><dd>{detail.organisation ?? "none"}</dd>
              <dt className="text-text-secondary">Stage</dt><dd>{STAGE[detail.stage] ?? detail.stage}</dd>
              <dt className="text-text-secondary">Topic</dt><dd>{detail.context ?? "general"}</dd>
              <dt className="text-text-secondary">Building</dt><dd className="whitespace-pre-wrap">{detail.building}</dd>
              <dt className="text-text-secondary">Needs</dt><dd className="whitespace-pre-wrap">{detail.need}</dd>
              <dt className="text-text-secondary">Received</dt><dd>{eatDateTime(detail.createdAt)} EAT</dd>
            </dl>
            {canWrite ? (
              <div className="mt-4 flex flex-col gap-3">
                <Select id="lead-status" label="Status" value={status} onChange={(e) => setStatus(e.target.value as LeadStatus)}>
                  {(Object.keys(STATUS_LABEL) as LeadStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </Select>
                <label htmlFor="lead-note" className="block text-sm font-medium">Staff note</label>
                <textarea id="lead-note" value={note} maxLength={1000} rows={3} onChange={(e) => setNote(e.target.value)} className="block w-full rounded-md border border-border bg-surface-0 px-3 py-2 text-sm text-text-primary" />
                <p className="m-0 text-xs text-text-meta">Notes are for staff only and are not written to the audit log.</p>
                {error ? <Alert>{error}</Alert> : null}
              </div>
            ) : null}
          </>
        ) : null}
      </EntityDrawer>
      <ConfirmDialog
        open={confirmDelete}
        level={2}
        onClose={() => setConfirmDelete(false)}
        title={`Delete the enquiry from ${detail?.name ?? "this sender"}`}
        description="Use this for a deletion request under the Data Protection Act, 2019. The enquiry is removed for good. The audit log records the reason and who did it, never the message."
        confirmLabel="Delete lead"
        loading={busy}
        error={deleteError}
        onConfirm={remove}
      />
    </>
  );
}
