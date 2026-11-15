"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { apiSend } from "@/lib/client-api";
import { clearIfOtherUserData } from "@/lib/local-data";
import { hardNavigate } from "@/lib/hard-navigate";
import { errorClass, fieldClass, labelClass } from "./styles";

export function LoginForm({ next }: { next: string }) {
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const form = new FormData(e.currentTarget);
    const res = await apiSend<{ user?: { id: string } }>("POST", "/auth/login", { email: String(form.get("email")), password: String(form.get("password")) });
    if (res.ok) {
      const id = res.data?.user?.id;
      if (id) clearIfOtherUserData(id);
      hardNavigate(next); // full load: no React state or router cache from the previous account
      return;
    }
    setBusy(false);
    setError(res.status === 429 ? "Too many attempts. Please wait a little and try again." : res.status === 401 ? "E-mail or password is incorrect." : (res.message ?? "Sign-in failed."));
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="max-w-md">
      <div>
        <label htmlFor="email" className={labelClass}>E-mail</label>
        <input id="email" name="email" type="email" autoComplete="username" required className={fieldClass} />
      </div>
      <div className="mt-5">
        <label htmlFor="password" className={labelClass}>Password</label>
        <input id="password" name="password" type="password" autoComplete="current-password" required className={fieldClass} />
      </div>
      <div role="alert" aria-live="assertive">{error && <p className={errorClass}>{error}</p>}</div>
      <Button type="submit" size="lg" className="mt-6 w-full sm:w-auto" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</Button>
    </form>
  );
}
