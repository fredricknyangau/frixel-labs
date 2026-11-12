"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Alert, Button, Field } from "@/components/ui";
import { apiSend } from "@/lib/client-api";

interface LoginResponse {
  user: { id: string };
  mfa?: "enrol_required" | "verify_required";
}

export function SignInForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    const res = await apiSend<LoginResponse>("POST", "/auth/login", { email: form.get("email"), password: form.get("password") });
    if (!res.ok) {
      setBusy(false);
      setError(res.status === 429 ? "Too many attempts. Wait a moment and try again." : (res.message ?? "Sign-in failed."));
      return;
    }
    if (!res.data.mfa) {
      // A learner account: it has no place in the console. End the session we just created.
      await apiSend("POST", "/auth/logout");
      setBusy(false);
      setError("This account does not have admin access.");
      return;
    }
    router.replace("/mfa");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-4" noValidate>
      <Field id="email" name="email" type="email" label="Email" autoComplete="username" required />
      <Field id="password" name="password" type="password" label="Password" autoComplete="current-password" required />
      {error ? <Alert>{error}</Alert> : null}
      <Button type="submit" disabled={busy} className="w-full">{busy ? "Signing in…" : "Continue"}</Button>
      <p className="text-sm text-text-secondary">Staff accounts need an authenticator app. You will be asked for a code next.</p>
    </form>
  );
}
