"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { useToast } from "@/components/toast";
import { Button, ConfirmDialog, DataTable, StatusPill, type DataTableColumn } from "@/components/ui";
import { apiFetch, apiSend } from "@/lib/client-api";
import { eatFull } from "@/lib/format";
import type { CourseEnrolment, SearchResponse } from "@/lib/types";

const FILTERS = [
  { key: "active", label: "Active" },
  { key: "revoked", label: "Revoked" },
  { key: "all", label: "All" },
] as const;

export function EnrolmentsTable({ courseSlug, items, status, canWrite }: { courseSlug: string; items: CourseEnrolment[]; status: string; canWrite: boolean }) {
  const router = useRouter();
  const toast = useToast();
  const [grantOpen, setGrantOpen] = useState(false);
  const [revoking, setRevoking] = useState<CourseEnrolment | null>(null);
  const [error, setError] = useState<string | null>(null);

  const columns: DataTableColumn<CourseEnrolment>[] = [
    {
      key: "learner",
      header: "Learner",
      render: (e) => (
        <div>
          <Link className="text-text-primary underline decoration-border underline-offset-2 hover:decoration-accent" href={`/academy/learners/${e.user_id}`}>{e.display_name}</Link>
          <div className="break-all text-xs text-text-secondary">{e.email_masked}</div>
        </div>
      ),
    },
    { key: "state", header: "Access", render: (e) => <StatusPill status={e.revoked_at ? "revoked" : "active"} /> },
    { key: "source", header: "Source", render: (e) => <span className="font-mono text-xs">{e.source.replace(/_/g, " ")}</span> },
    { key: "since", header: "Since (EAT)", render: (e) => <span className="text-xs">{eatFull(e.created_at)}</span> },
    ...(canWrite
      ? [
          {
            key: "actions",
            header: <span className="sr-only">Actions</span>,
            render: (e: CourseEnrolment) =>
              e.revoked_at ? null : (
                <Button variant="danger" onClick={() => { setError(null); setRevoking(e); }} aria-label={`Revoke access for ${e.display_name}`}>Revoke…</Button>
              ),
          },
        ]
      : []),
  ];

  return (
    <>
      <DataTable
        caption="Enrolments"
        columns={columns}
        data={items}
        keyExtractor={(e) => e.user_id}
        hasActiveFilters={status !== "active"}
        emptyTitle="No one has access yet"
        emptyDescription="Grant access here, or approve an access request."
        emptyPill={{ label: "Empty", variant: "mute" }}
        toolbar={
          <>
            <nav aria-label="Enrolment filter" className="flex gap-1.5">
              {FILTERS.map((f) => (
                <Link
                  key={f.key}
                  href={`/academy/courses/${courseSlug}?tab=enrolments&status=${f.key}`}
                  aria-current={f.key === status ? "page" : undefined}
                  className={`inline-flex min-h-8 items-center rounded-md border px-3 text-xs ${f.key === status ? "border-accent text-text-primary" : "border-border text-text-secondary hover:text-text-primary"}`}
                >
                  {f.label}
                </Link>
              ))}
            </nav>
            {canWrite ? <Button onClick={() => setGrantOpen(true)}>Grant access…</Button> : null}
          </>
        }
      />
      <GrantModal open={grantOpen} courseSlug={courseSlug} onClose={() => setGrantOpen(false)} onDone={() => { setGrantOpen(false); router.refresh(); }} />
      <ConfirmDialog
        open={revoking !== null}
        level={2}
        onClose={() => setRevoking(null)}
        title={`Revoke ${courseSlug} access for ${revoking?.display_name ?? ""}`}
        description="Progress is kept; access can be granted again later."
        confirmLabel="Revoke access"
        error={error}
        onConfirm={async (reason) => {
          if (!revoking) return;
          const res = await apiSend("POST", `/admin/learners/${revoking.user_id}/access`, { action: "revoke", courseSlug, reason });
          if (!res.ok) return setError(res.status === 409 ? "This learner no longer has active access. Reload the page." : (res.message ?? "That did not work."));
          toast("Access revoked.", "ok");
          setRevoking(null);
          router.refresh();
        }}
      />
    </>
  );
}

/** Finds a learner through the existing search endpoint (name or email prefix, masked results), then grants access. */
function GrantModal({ open, courseSlug, onClose, onDone }: { open: boolean; courseSlug: string; onClose: () => void; onDone: () => void }) {
  const [term, setTerm] = useState("");
  const [results, setResults] = useState<Array<{ id: string; label: string; sublabel: string }>>([]);
  const [picked, setPicked] = useState<{ id: string; label: string } | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const shown = term.trim().length >= 2 ? results : []; // stale results are hidden, never cleared inside the effect

  useEffect(() => {
    if (!open || term.trim().length < 2) return;
    let live = true;
    const timer = setTimeout(async () => {
      const res = await apiFetch<SearchResponse>(`/admin/search?q=${encodeURIComponent(term.trim())}`);
      if (!live) return;
      if (!res.ok) return setSearchError(res.status === 403 ? "You cannot search learners." : "Search failed. Try again.");
      setSearchError(null);
      const seen = new Set<string>();
      const people = res.data.groups
        .filter((g) => g.kind === "person" || g.kind === "learner")
        .flatMap((g) => g.items)
        .filter((i) => {
          if (seen.has(i.id)) return false;
          seen.add(i.id);
          return true;
        });
      setResults(people);
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [term, open]);

  function close() {
    setTerm("");
    setPicked(null);
    setResults([]);
    onClose();
  }

  return (
    <Modal open={open} onClose={close} title={`Grant access to ${courseSlug}`}>
      {!picked ? (
        <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="grant-search" className="block text-xs font-medium text-text-secondary">Find a person by name or email</label>
            <input id="grant-search" value={term} onChange={(e) => setTerm(e.target.value)} autoComplete="off" className="block min-h-[34px] w-full rounded-md border border-border bg-surface-0 px-3 text-sm focus-visible:outline-2 focus-visible:outline-accent" />
          </div>
          {searchError ? <p role="alert" className="m-0 text-xs text-danger">{searchError}</p> : null}
          <ul className="m-0 list-none space-y-1 p-0" aria-label="Matching people">
            {shown.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => setPicked({ id: r.id, label: r.label })} className="flex min-h-9 w-full flex-col items-start rounded-md border border-border bg-surface-1 px-3 py-1.5 text-left text-sm hover:bg-surface-2">
                  <span>{r.label}</span>
                  <span className="text-xs text-text-secondary">{r.sublabel}</span>
                </button>
              </li>
            ))}
          </ul>
          {term.trim().length >= 2 && shown.length === 0 && !searchError ? <p className="m-0 text-xs text-text-secondary">No accounts match.</p> : null}
        </div>
      ) : (
        <ReasonForm
          submit={(reason) => apiSend("POST", `/admin/people/${picked.id}/access`, { action: "grant", courseSlug, reason })}
          confirmLabel={`Grant access to ${picked.label}`}
          onSuccess={() => { close(); onDone(); }}
        >
          <p className="m-0 text-sm">Grant <strong>{picked.label}</strong> access to <span className="font-mono">{courseSlug}</span>.</p>
          <button type="button" className="text-xs text-info underline" onClick={() => setPicked(null)}>Choose someone else</button>
        </ReasonForm>
      )}
    </Modal>
  );
}
