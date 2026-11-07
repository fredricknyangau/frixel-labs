"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import { errorClass, fieldClass, labelClass } from "./styles";

export function InviteForm({ token }: { token: string }) {
  const router = useRouter();
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = String(form.get("password"));
    if (password !== String(form.get("confirm"))) return setErrors(["The two passwords do not match."]);
    setBusy(true);
    setErrors([]);
    const res = await apiSend("POST", `/auth/invites/${encodeURIComponent(token)}/accept`, { displayName: String(form.get("displayName")), password });
    if (res.ok) return router.replace("/login?created=1");
    setBusy(false);
    if (res.code === "invite_invalid") return setErrors(["This invite link is invalid, already used, or has expired. Ask for a new one."]);
    if (res.code === "conflict") return setErrors(["An account with this e-mail already exists. Try signing in."]);
    const pw = (res.details as { password?: string[] } | undefined)?.password;
    setErrors(pw ? pw.map((p) => `Password ${p}.`) : [res.message ?? "Could not create the account."]);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="max-w-md">
      <div>
        <label htmlFor="displayName" className={labelClass}>Your name</label>
        <input id="displayName" name="displayName" required maxLength={80} autoComplete="name" className={fieldClass} />
      </div>
      <div className="mt-5">
        <label htmlFor="password" className={labelClass}>Password</label>
        <input id="password" name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" aria-describedby="pw-hint" className={fieldClass} />
        <p id="pw-hint" className="mt-2 text-sm text-text-secondary">At least 12 characters. A few random words work well.</p>
      </div>
      <div className="mt-5">
        <label htmlFor="confirm" className={labelClass}>Confirm password</label>
        <input id="confirm" name="confirm" type="password" required autoComplete="new-password" className={fieldClass} />
      </div>
      <div role="alert" aria-live="assertive">{errors.length > 0 && <ul className={errorClass}>{errors.map((m) => <li key={m}>{m}</li>)}</ul>}</div>
      <Button type="submit" size="lg" className="mt-6 w-full sm:w-auto" disabled={busy}>{busy ? "Creating…" : "Create account"}</Button>
    </form>
  );
}
