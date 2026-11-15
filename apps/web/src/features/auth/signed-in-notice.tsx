"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { hardNavigate } from "@/lib/hard-navigate";
import { errorClass } from "./styles";
import { endSession, SIGN_OUT_ERROR } from "./session";
import { routes } from "@/lib/routes";

/** Shown instead of the form when someone is already signed in on /login or /invite/[token]. */
export function SignedInNotice({ displayName, mode, next }: { displayName: string; mode: "login" | "invite"; next?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  async function switchAccount() {
    setBusy(true);
    setError(false);
    if (await endSession()) {
      const q = new URLSearchParams(window.location.search);
      q.delete("created");
      hardNavigate(window.location.pathname + (q.size ? `?${q}` : "")); // full reload of this same page
      return;
    }
    setBusy(false);
    setError(true);
  }

  return (
    <div className="max-w-md">
      <p data-testid="signed-in-notice" className="text-base">
        You&apos;re signed in as <strong>{displayName}</strong>.{mode === "invite" && " This invite is for a new account."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        {mode === "login" && <Button size="lg" onClick={() => hardNavigate(next ?? routes.learnHref())}>Continue</Button>}
        <Button size="lg" variant={mode === "login" ? "secondary" : "primary"} onClick={switchAccount} disabled={busy}>
          {mode === "login" ? "Sign in as someone else" : "Sign out and continue"}
        </Button>
      </div>
      <div role="alert" aria-live="assertive">{error && <p className={errorClass}>{SIGN_OUT_ERROR}</p>}</div>
    </div>
  );
}
