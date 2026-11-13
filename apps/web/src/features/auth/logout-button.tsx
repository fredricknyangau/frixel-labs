"use client";

import { useState } from "react";
import { hardNavigate } from "@/lib/hard-navigate";
import { endSession, SIGN_OUT_ERROR } from "./session";

export function LogoutButton({ className, children, label }: { className?: string; children?: React.ReactNode; label?: string } = {}) {
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError(false);
          if (await endSession()) {
            hardNavigate("/login"); // no React state or router cache survives
            return;
          }
          setBusy(false);
          setError(true);
        }}
        aria-label={label}
        className={className ?? "inline-flex min-h-11 items-center rounded-full px-3 text-sm text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"}
      >
        {children ?? "Sign out"}
      </button>
      <p role="alert" className={error ? "px-3 pb-2 text-sm text-danger" : "sr-only"}>{error ? SIGN_OUT_ERROR : ""}</p>
    </>
  );
}
