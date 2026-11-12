"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { InviteLinkPanel } from "@/components/invite-link-panel";
import { RevealEmail } from "@/components/reveal-email";
import { useToast } from "@/components/toast";
import { Button, ConfirmDialog, DataTable, EntityDrawer, Select, StatusPill, type DataTableColumn } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import { eatDateTime } from "@/lib/format";
import type { AccessRequest, BatchDecisionItem, IssuedInvite } from "@/lib/types";

type Dialog = null | "reject-batch" | "reject-one";

export function RequestsTable({
  items,
  courses,
  canDecide,
  canReveal,
  review,
  hasFilters,
}: {
  items: AccessRequest[];
  courses: string[];
  canDecide: boolean;
  canReveal: boolean;
  review: AccessRequest | null;
  hasFilters: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const toast = useToast();
  const [selected, setSelected] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog>(null);
  const [dialogError, setDialogError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Links exist only here, in memory, until the panel is closed.
  const [links, setLinks] = useState<IssuedInvite[]>([]);
  const [course, setCourse] = useState("");

  const pendingIds = new Set(items.filter((r) => r.status === "pending").map((r) => r.id));

  function setReview(id: string | null) {
    const next = new URLSearchParams(search.toString());
    if (id) next.set("review", id);
    else next.delete("review");
    router.replace(`${pathname}?${next}`, { scroll: false });
  }

  /** Reports every outcome. `failed` keeps its row selected and shows the API's message. */
  function report(results: BatchDecisionItem[]) {
    const count = (o: BatchDecisionItem["outcome"]) => results.filter((r) => r.outcome === o).length;
    const done = count("approved") + count("rejected");
    const parts: string[] = [];
    if (done) parts.push(`${count("approved") ? `${count("approved")} approved` : `${count("rejected")} rejected`}`);
    if (count("already_decided")) parts.push(`${count("already_decided")} already decided by someone else`);
    if (count("not_found")) parts.push(`${count("not_found")} no longer exist`);
    if (parts.length) toast(parts.join(" · "), done ? "ok" : "info");
    for (const f of results.filter((r) => r.outcome === "failed")) {
      toast(f.error?.message ?? "That request could not be decided.", "bad");
    }
    const failed = new Set(results.filter((r) => r.outcome === "failed").map((r) => r.id));
    setSelected((prev) => prev.filter((id) => failed.has(id)));
    const issued = results.flatMap((r) => (r.invite ? [{ id: r.invite.id, expires_at: r.invite.expires_at, link: r.invite.link }] : []));
    if (issued.length) setLinks(issued);
    router.refresh();
  }

  async function batch(decision: "approve" | "reject", reason?: string) {
    setBusy(true);
    const res = await apiSend<{ results: BatchDecisionItem[] }>("POST", "/admin/access-requests/decisions", { ids: selected, decision, ...(reason ? { reason } : {}) });
    setBusy(false);
    if (!res.ok) {
      const msg = res.status === 403 ? "You cannot decide requests." : (res.message ?? "The decisions could not be sent.");
      if (dialog) setDialogError(msg);
      else toast(msg, "bad");
      return false;
    }
    report(res.data.results);
    return true;
  }

  async function decideOne(decision: "approve" | "reject", reason: string) {
    if (!review) return false;
    setBusy(true);
    const res = await apiSend<{ decision: string; invite: IssuedInvite | null }>("POST", `/admin/access-requests/${review.id}/decision`, {
      decision,
      reason,
      ...(decision === "approve" && course ? { courseSlug: course } : {}),
    });
    setBusy(false);
    if (!res.ok) {
      const msg = res.status === 409 ? "Someone else already decided this request." : (res.message ?? "That did not work.");
      if (dialog) setDialogError(msg);
      else toast(msg, "bad");
      return false;
    }
    toast(decision === "approve" ? "Approved. Invite created." : "Rejected.", "ok");
    if (res.data.invite) setLinks([res.data.invite]);
    setReview(null);
    router.refresh();
    return true;
  }

  const columns: DataTableColumn<AccessRequest>[] = [
    { key: "createdAt", header: "Received (EAT)", render: (r) => <span className="font-mono text-xs">{eatDateTime(r.createdAt)}</span> },
    {
      key: "name",
      header: "Applicant",
      render: (r) => (
        <button type="button" onClick={() => setReview(r.id)} className="text-left hover:underline" aria-label={`Review request from ${r.name}`}>
          <span className="block">{r.name}</span>
          <span className="block break-all text-xs text-text-secondary">{r.email_masked}</span>
        </button>
      ),
    },
    { key: "courseSlug", header: "Course", render: (r) => <span className="font-mono text-xs">{r.courseSlug ?? "none"}</span> },
    {
      key: "status",
      header: "Status",
      render: (r) => (
        <div>
          <StatusPill status={r.status} />
          {r.status !== "pending" ? (
            <div className="mt-1 max-w-xs text-xs text-text-secondary">
              {r.decided_by_display_name ? `${r.decided_by_display_name}${r.decided_at ? ` · ${eatDateTime(r.decided_at)}` : ""}` : null}
              {r.reason ? <div>{r.reason}</div> : null}
            </div>
          ) : null}
        </div>
      ),
    },
  ];

  const selectable = canDecide;
  const visibleSelected = selected.filter((id) => pendingIds.has(id));

  return (
    <>
      {links.length > 0 ? (
        <section aria-label="New invite links" className="space-y-3 rounded-md border border-border-card bg-surface-0 p-4">
          <p className="text-sm font-medium">Invite links · shown once</p>
          {links.map((l) => (
            <InviteLinkPanel key={l.id} invite={l} onDone={() => setLinks((prev) => prev.filter((x) => x.id !== l.id))} />
          ))}
        </section>
      ) : null}
      <DataTable
        caption="Access requests"
        columns={columns}
        data={items}
        keyExtractor={(r) => r.id}
        selectable={selectable}
        selectedKeys={visibleSelected}
        onSelectionChange={(keys) => setSelected(keys.filter((k) => pendingIds.has(k)))}
        batchActions={
          <>
            <Button disabled={busy} onClick={() => batch("approve")}>{`Approve ${visibleSelected.length}`}</Button>
            <Button variant="secondary" disabled={busy} onClick={() => { setDialogError(null); setDialog("reject-batch"); }}>Reject…</Button>
          </>
        }
        emptyTitle={hasFilters ? "Nothing here" : "Queue clear"}
        emptyDescription="No requests match this view."
        hasActiveFilters={hasFilters}
        onClearFilters={() => router.push(pathname)}
      />
      <EntityDrawer
        open={review !== null}
        onClose={() => setReview(null)}
        eyebrow="Access request"
        title={review?.name ?? ""}
        badge={review ? <StatusPill status={review.status} /> : undefined}
        footer={
          review && review.status === "pending" && canDecide ? (
            <>
              <Button variant="secondary" onClick={() => { setDialogError(null); setDialog("reject-one"); }}>Reject…</Button>
              <Button disabled={busy} onClick={() => decideOne("approve", "Approved from the review drawer")}>Approve</Button>
            </>
          ) : undefined
        }
      >
        {review ? (
          <>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-2 text-sm">
              <dt className="text-text-secondary">Email</dt>
              <dd><RevealEmail masked={review.email_masked} path={`/admin/access-requests/${review.id}/reveal`} canReveal={canReveal} /></dd>
              <dt className="text-text-secondary">Course</dt><dd>{review.courseSlug ?? "none chosen"}</dd>
              <dt className="text-text-secondary">Experience</dt><dd>{review.experienceLevel}</dd>
              <dt className="text-text-secondary">Hours / week</dt><dd>{review.hoursPerWeek}</dd>
              <dt className="text-text-secondary">Device</dt><dd>{review.device}</dd>
              <dt className="text-text-secondary">Motivation</dt><dd className="whitespace-pre-wrap">{review.motivation}</dd>
              <dt className="text-text-secondary">Received</dt><dd>{eatDateTime(review.createdAt)} EAT</dd>
              {review.status !== "pending" ? (
                <>
                  <dt className="text-text-secondary">Decided by</dt><dd>{review.decided_by_display_name ?? "unknown"}{review.decided_at ? ` · ${eatDateTime(review.decided_at)}` : ""}</dd>
                  <dt className="text-text-secondary">Reason</dt><dd>{review.reason ?? "none"}</dd>
                </>
              ) : null}
            </dl>
            {review.status === "pending" && canDecide ? (
              <Select id="drawer-course" label="Course the invite grants" value={course || (review.courseSlug && courses.includes(review.courseSlug) ? review.courseSlug : "")} onChange={(e) => setCourse(e.target.value)}>
                <option value="">No course (invite only)</option>
                {courses.map((slug) => <option key={slug} value={slug}>{slug}</option>)}
              </Select>
            ) : null}
          </>
        ) : null}
      </EntityDrawer>
      <ConfirmDialog
        open={dialog === "reject-batch"}
        level={2}
        onClose={() => setDialog(null)}
        title={`Reject ${visibleSelected.length} request${visibleSelected.length === 1 ? "" : "s"}`}
        description="The reason is saved to the audit log for every request. Applicants are not emailed."
        confirmLabel="Reject"
        loading={busy}
        error={dialogError}
        onConfirm={async (reason) => { if (await batch("reject", reason)) setDialog(null); }}
      />
      <ConfirmDialog
        open={dialog === "reject-one"}
        level={2}
        onClose={() => setDialog(null)}
        title={`Reject ${review?.name ?? "request"}`}
        description="The reason is saved to the audit log."
        confirmLabel="Reject request"
        loading={busy}
        error={dialogError}
        onConfirm={async (reason) => { if (await decideOne("reject", reason)) setDialog(null); }}
      />
    </>
  );
}
