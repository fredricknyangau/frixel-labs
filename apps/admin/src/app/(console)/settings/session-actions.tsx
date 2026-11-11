"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Alert, Button } from "@/components/ui";
import { apiSend } from "@/lib/client-api";

export function RevokeSession({ id }: { id: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <div className="space-y-2">
      <Button variant="secondary" disabled={busy} onClick={async () => {
        setBusy(true);
        setError(null);
        const res = await apiSend("POST", `/admin/sessions/${id}/revoke`, {});
        setBusy(false);
        if (!res.ok) return setError(res.message ?? "That did not work.");
        router.refresh();
      }}>Revoke</Button>
      {error ? <Alert>{error}</Alert> : null}
    </div>
  );
}
