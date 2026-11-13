"use client";

import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import type { IssuedInvite } from "@/lib/types";

/**
 * The invite link is shown ONCE (the API never returns it again and only stores its hash). The invitee is also
 * emailed when email is set up (ADR-0023); Copy link stays as the fallback.
 */
export function InviteLinkPanel({ invite, onDone }: { invite: IssuedInvite; onDone: () => void }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="space-y-4">
      <Alert tone="info">
        {invite.email === "queued" ? "The invitee is being emailed this link. " : invite.email === "not_configured" ? "Email isn't set up: send this link to the invitee yourself. " : ""}
        Copy this link now if you need it. It is shown only once and cannot be recovered; it expires {new Date(invite.expires_at).toUTCString()}.
      </Alert>
      <label htmlFor="invite-link" className="block text-sm font-medium">Invite link</label>
      <input
        id="invite-link"
        readOnly
        value={invite.link}
        onFocus={(e) => e.currentTarget.select()}
        className="block min-h-11 w-full rounded-md border border-border bg-surface-2 px-3 font-mono text-xs"
      />
      <div className="flex flex-wrap gap-3">
        <Button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite.link);
              setCopied(true);
            } catch {
              setCopied(false); // clipboard blocked: the field above is selectable
            }
          }}
        >
          {copied ? "Copied" : "Copy link"}
        </Button>
        <Button variant="secondary" onClick={onDone}>Done</Button>
      </div>
      <p role="status" className="sr-only">{copied ? "Link copied to the clipboard" : ""}</p>
    </div>
  );
}
