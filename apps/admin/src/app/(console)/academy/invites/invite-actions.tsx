"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { InviteLinkPanel } from "@/components/invite-link-panel";
import { Modal } from "@/components/modal";
import { ReasonForm } from "@/components/reason-form";
import { Button, Field, Select } from "@/components/ui";
import { useToast } from "@/components/toast";
import { apiSend } from "@/lib/client-api";
import type { Invite, IssuedInvite } from "@/lib/types";

/** Revoke / reissue one invite. A reissued link is shown once, like any new link. */
const emailedToast = (issued: IssuedInvite) => (issued.email === "queued" ? "Invite emailed" : "Email isn't set up: copy the link");

export function InviteRowActions({ invite }: { invite: Invite }) {
  const router = useRouter();
  const toast = useToast();
  const [mode, setMode] = useState<null | "revoke" | "reissue" | "link">(null);
  const [issued, setIssued] = useState<IssuedInvite | null>(null);

  function close() {
    const changed = mode !== null;
    setMode(null);
    setIssued(null);
    if (changed) router.refresh();
  }

  const canRevoke = invite.status === "open";
  const canReissue = invite.status !== "used" && invite.role === "learner";

  return (
    <div className="flex flex-wrap justify-end gap-2">
      {canRevoke ? <Button variant="secondary" onClick={() => setMode("revoke")} aria-label={`Revoke invite for ${invite.email_masked}`}>Revoke</Button> : null}
      {canReissue ? <Button variant="secondary" onClick={() => setMode("reissue")} aria-label={`Reissue invite for ${invite.email_masked}`}>Reissue</Button> : null}
      <Modal open={mode !== null} onClose={close} title={mode === "link" ? "New invite link" : mode === "revoke" ? `Revoke invite for ${invite.email_masked}` : `Reissue invite for ${invite.email_masked}`}>
        {mode === "revoke" ? (
          <ReasonForm submit={(reason) => apiSend("POST", `/admin/invites/${invite.id}/revoke`, { reason })} confirmLabel="Revoke invite" tone="secondary" onSuccess={close}>
            <p className="text-sm text-text-secondary">The link stops working immediately.</p>
          </ReasonForm>
        ) : null}
        {mode === "reissue" ? (
          <ReasonForm
            submit={(reason) => apiSend<{ invite: IssuedInvite }>("POST", `/admin/invites/${invite.id}/reissue`, { reason })}
            confirmLabel="Reissue invite"
            onSuccess={(data) => {
              setIssued(data.invite);
              toast(emailedToast(data.invite), data.invite.email === "queued" ? "ok" : "info");
              setMode("link");
            }}
          >
            <p className="text-sm text-text-secondary">Any open link for this person is revoked and a new 72-hour link is created and emailed.</p>
          </ReasonForm>
        ) : null}
        {mode === "link" && issued ? <InviteLinkPanel invite={issued} onDone={close} /> : null}
      </Modal>
    </div>
  );
}

export function NewInvite({ courses }: { courses: string[] }) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [issued, setIssued] = useState<IssuedInvite | null>(null);
  const [email, setEmail] = useState("");
  const [course, setCourse] = useState("");

  function close() {
    const changed = issued !== null;
    setOpen(false);
    setIssued(null);
    setEmail("");
    if (changed) router.refresh();
  }

  return (
    <>
      <Button onClick={() => setOpen(true)}>New invite</Button>
      <Modal open={open} onClose={close} title={issued ? "Invite created" : "New invite"}>
        {issued ? (
          <InviteLinkPanel invite={issued} onDone={close} />
        ) : (
          <ReasonForm
            submit={(reason) => apiSend<{ invite: IssuedInvite }>("POST", "/admin/invites", { email, reason, ...(course ? { courseSlug: course } : {}) })}
            confirmLabel="Create invite"
            onSuccess={(data) => {
              setIssued(data.invite);
              toast(emailedToast(data.invite), data.invite.email === "queued" ? "ok" : "info");
            }}
          >
            <Field id="invite-email" type="email" label="Email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="off" required />
            <Select id="invite-course" label="Course the invite grants" value={course} onChange={(e) => setCourse(e.target.value)}>
              <option value="">No course (invite only)</option>
              {courses.map((slug) => <option key={slug} value={slug}>{slug}</option>)}
            </Select>
            <p className="text-sm text-text-secondary">Creates a learner invite that expires in 72 hours.</p>
          </ReasonForm>
        )}
      </Modal>
    </>
  );
}
