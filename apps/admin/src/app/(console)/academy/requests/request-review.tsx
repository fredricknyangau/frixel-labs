"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteLinkPanel } from "@/components/invite-link-panel";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { Button, Select } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import type { AccessRequest, IssuedInvite } from "@/lib/types";

type Mode = "details" | "approve" | "reject" | "link";

export function RequestReview({ request, courses }: { request: AccessRequest; courses: string[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<Mode>("details");
  const [course, setCourse] = useState(request.courseSlug && courses.includes(request.courseSlug) ? request.courseSlug : "");
  const [invite, setInvite] = useState<IssuedInvite | null>(null);

  function close() {
    const changed = mode === "link" || mode === "approve" || mode === "reject";
    setOpen(false);
    setMode("details");
    setInvite(null); // the link is gone once the dialog closes
    if (changed) router.refresh();
  }

  const decide = (decision: "approve" | "reject") => (reason: string) =>
    apiSend<{ decision: string; invite: IssuedInvite | null }>("POST", `/admin/access-requests/${request.id}/decision`, {
      decision,
      reason,
      ...(decision === "approve" && course ? { courseSlug: course } : {}),
    });

  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label={`Review request from ${request.name}`}>Review</Button>
      <Modal open={open} onClose={close} title={mode === "link" ? "Invite created" : `Request from ${request.name}`}>
        {mode === "link" && invite ? (
          <InviteLinkPanel invite={invite} onDone={close} />
        ) : (
          <>
            <dl className="grid grid-cols-[8rem_1fr] gap-x-3 gap-y-1 text-sm">
              <dt className="text-text-secondary">Email</dt><dd className="break-all">{request.email_masked}</dd>
              <dt className="text-text-secondary">Course</dt><dd>{request.courseSlug ?? "none chosen"}</dd>
              <dt className="text-text-secondary">Experience</dt><dd>{request.experienceLevel}</dd>
              <dt className="text-text-secondary">Hours / week</dt><dd>{request.hoursPerWeek}</dd>
              <dt className="text-text-secondary">Device</dt><dd>{request.device}</dd>
              <dt className="text-text-secondary">Motivation</dt><dd className="whitespace-pre-wrap">{request.motivation}</dd>
            </dl>
            {mode === "details" ? (
              <div className="flex flex-wrap gap-3">
                <Button onClick={() => setMode("approve")}>Approve…</Button>
                <Button variant="secondary" onClick={() => setMode("reject")}>Reject…</Button>
                <Button variant="secondary" onClick={close}>Close</Button>
              </div>
            ) : null}
            {mode === "approve" ? (
              <ReasonForm
                submit={decide("approve")}
                confirmLabel="Approve and create invite"
                onSuccess={(data) => {
                  setInvite(data.invite);
                  setMode("link");
                }}
              >
                <Select id="course" label="Course the invite grants" value={course} onChange={(e) => setCourse(e.target.value)}>
                  <option value="">No course (invite only)</option>
                  {courses.map((slug) => <option key={slug} value={slug}>{slug}</option>)}
                </Select>
                <p className="text-sm text-text-secondary">Approving creates a 72-hour invite. Access to the course is granted when it is accepted.</p>
              </ReasonForm>
            ) : null}
            {mode === "reject" ? (
              <ReasonForm submit={decide("reject")} confirmLabel="Reject request" tone="secondary" onSuccess={close} />
            ) : null}
          </>
        )}
      </Modal>
    </>
  );
}
