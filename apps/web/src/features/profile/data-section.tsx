"use client";
import Link from "next/link";
import { useState } from "react";
import { CopyLink } from "@/features/study/portfolio-status";
import { primaryBtn, SaveStatus, secondaryBtn } from "./ui";
import { routes } from "@/lib/routes";

export type PortfolioSummary = { state: "none" | "private" | "public" | "hidden"; publicUrl: string | null; hiddenReason?: string };

/** The name of the file the API suggests, else a dated default. */
function fileName(res: Response): string {
  const m = /filename="([^"]+)"/.exec(res.headers.get("Content-Disposition") ?? "");
  return m?.[1] ?? `frixel-my-data-${new Date().toISOString().slice(0, 10)}.json`;
}

/** Section 4: portfolio status with Copy link, and "Download my data" (the learner's own export, private categories included). */
export function DataSection({ portfolio }: { portfolio: PortfolioSummary }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [failure, setFailure] = useState("");

  async function download() {
    setBusy(true); setMessage(""); setFailure("");
    try {
      const res = await fetch("/api/v1/academy/me/export", { credentials: "same-origin", cache: "no-store" });
      if (res.status === 401) { setFailure("Your session has ended. Sign in again, then download your data."); return; }
      if (res.status === 429) { setFailure("Try again in a few minutes. Downloads are limited to a few every ten minutes."); return; }
      if (!res.ok) { setFailure("Could not prepare your download. Try again."); return; }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url; a.download = fileName(res); document.body.append(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      setMessage("Your data was downloaded as a JSON file.");
    } catch {
      setFailure("Could not reach the server. Check your connection and try again.");
    } finally { setBusy(false); }
  }
  const label = { none: "Not set up", private: "Private", public: "Public", hidden: "Hidden by Frixel" }[portfolio.state];
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold">Portfolio</h3>
        <p className="text-sm text-text-secondary">Status: <strong className="text-text-primary">{label}</strong>
          {portfolio.state === "hidden" && <> · Hidden by Frixel for review: {portfolio.hiddenReason?.trim() || "no reason was recorded"}</>}</p>
        {portfolio.publicUrl && (portfolio.state === "public" || portfolio.state === "hidden") && <CopyLink url={portfolio.publicUrl} live={portfolio.state === "public"} />}
        <div><Link href={routes.portfolioHref()} className={`${secondaryBtn} no-underline`}>{portfolio.state === "none" ? "Set up your portfolio" : "Open portfolio"}</Link></div>
      </div>
      <div className="flex flex-col gap-3">
        <h3 className="text-base font-semibold">Download my data</h3>
        <p className="max-w-prose text-sm text-text-secondary">Everything we hold about you, including your journal, notes, study sessions and profile, as one JSON file.</p>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" className={primaryBtn} disabled={busy} onClick={download}>{busy ? "Preparing…" : "Download my data"}</button>
          <SaveStatus saving={false} message={message} error={failure} />
        </div>
      </div>
    </div>
  );
}
