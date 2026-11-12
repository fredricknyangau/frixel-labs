"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Modal } from "@/components/modal";
import { Alert, Button } from "@/components/ui";
import { apiSend } from "@/lib/client-api";
import type { ProjectRow } from "@/lib/types";

/** Record a capstone defence (live or recorded). Append-only. */
export function DefenseDialog({ project }: { project: ProjectRow }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<"live" | "recorded">("live");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const questions = String(form.get("questions") ?? "").split("\n").map((q) => q.trim()).filter(Boolean);
    setBusy(true);
    setError(null);
    const res = await apiSend("POST", `/admin/projects/${project.id}/defense`, {
      format,
      ...(format === "recorded" ? { recordingUrl: String(form.get("recordingUrl") ?? "").trim() } : {}),
      questions,
      changeTaskResult: String(form.get("changeTaskResult") ?? "").trim(),
      outcome: form.get("outcome"),
      ...(String(form.get("remarks") ?? "").trim() ? { remarks: String(form.get("remarks")).trim() } : {}),
    });
    setBusy(false);
    if (!res.ok) return setError(res.message ?? "That did not work.");
    setOpen(false);
    router.refresh();
  }

  const input = "block w-full rounded-md border border-border bg-surface-2 px-3 py-2";
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)} aria-label={`Record defence for ${project.learner.displayName}`}>Record defence</Button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Record defence: ${project.learner.displayName}`}>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <div className="space-y-1.5">
            <label htmlFor="format" className="block text-sm font-medium">Format</label>
            <select id="format" value={format} onChange={(e) => setFormat(e.target.value as "live" | "recorded")} className="block min-h-11 w-full rounded-md border border-border bg-surface-2 px-3">
              <option value="live">Live</option>
              <option value="recorded">Recorded</option>
            </select>
          </div>
          {format === "recorded" ? (
            <div className="space-y-1.5">
              <label htmlFor="recordingUrl" className="block text-sm font-medium">Recording link (https)</label>
              <input id="recordingUrl" name="recordingUrl" type="url" required className={input} />
            </div>
          ) : null}
          <div className="space-y-1.5">
            <label htmlFor="questions" className="block text-sm font-medium">Questions asked (one per line)</label>
            <textarea id="questions" name="questions" rows={3} className={input} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="changeTaskResult" className="block text-sm font-medium">Result of the change task</label>
            <textarea id="changeTaskResult" name="changeTaskResult" rows={3} required maxLength={2000} className={input} />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="outcome" className="block text-sm font-medium">Outcome</label>
            <select id="outcome" name="outcome" required defaultValue="passed" className="block min-h-11 w-full rounded-md border border-border bg-surface-2 px-3">
              <option value="passed">Passed</option>
              <option value="revisit">Revisit</option>
            </select>
          </div>
          <div className="space-y-1.5">
            <label htmlFor="remarks" className="block text-sm font-medium">Remarks (optional)</label>
            <textarea id="remarks" name="remarks" rows={2} className={input} />
          </div>
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" disabled={busy} className="w-full">{busy ? "Saving…" : "Record defence"}</Button>
        </form>
      </Modal>
    </>
  );
}
