import { notFound, redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import type { PillVariant } from "@/components/ui";
import type { ApiResult } from "@/lib/api";

/**
 * One place for how a server page reacts to a failed API call: 401 goes to sign-in (or the MFA step), 404 renders the
 * console not-found page, 403 / 409 / unreachable render an explicit message. Never call with `ok: true`.
 */
export function failureView(res: Extract<ApiResult<unknown>, { ok: false }>, what: string) {
  if (res.status === 401) redirect(res.code === "mfa_required" ? "/mfa" : res.code === "step_up_required" ? "/mfa" : "/sign-in");
  if (res.status === 404) notFound();
  const message =
    res.status === 403
      ? `You do not have access to ${what}.`
      : res.status === 409
        ? `${what[0]!.toUpperCase()}${what.slice(1)} changed while you were looking. Reload the page.`
        : res.status === 0
          ? "The server could not be reached. Try again in a moment."
          : `${what[0]!.toUpperCase()}${what.slice(1)} could not be loaded.`;
  return <Alert>{message}</Alert>;
}

export const CONTENT_STATUS_VARIANT: Record<string, PillVariant> = {
  published: "ok",
  approved: "ok",
  in_review: "warn",
  draft: "mute",
  retired: "mute",
  succeeded: "ok",
  failed: "bad",
  running: "info",
  dry_run: "mute",
};
