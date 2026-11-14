"use client";

import { useRouter } from "next/navigation";
import { useMemo, useState, type FormEvent } from "react";
import qrcode from "qrcode-generator";
import { Alert, Button, Card, Field } from "@/components/ui";
import { apiSend } from "@/lib/client-api";

type Step = "password" | "scan" | "recovery" | "verify";

/** Staff MFA (ADR-0019): enrol an authenticator (password, secret, code, recovery codes) or verify a sign-in. */
export function MfaFlow({ enrolled }: { enrolled: boolean }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(enrolled ? "verify" : "password");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [setup, setSetup] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [codes, setCodes] = useState<string[]>([]);
  const [saved, setSaved] = useState(false);
  // The operator-issued code authorises the first enrolment; kept in memory only, for the confirm step.
  const [enrolmentToken, setEnrolmentToken] = useState("");

  // Drawn in the browser from the otpauth URI: the secret never leaves this page (no QR service, no remote image).
  const qrDataUrl = useMemo(() => {
    if (!setup) return null;
    const qr = qrcode(0, "M");
    qr.addData(setup.otpauthUri);
    qr.make();
    return qr.createDataURL(8, 32); // 8 px per module, 4-module (32 px) quiet zone
  }, [setup]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    await action();
    setBusy(false);
  }

  const fail = (res: { status: number; message?: string }) =>
    setError(res.status === 429 ? "Too many attempts. Wait a moment and try again." : (res.message ?? "That did not work."));

  const begin = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    const password = form.get("password");
    const token = String(form.get("enrolmentToken") ?? "").trim();
    return run(async () => {
      const res = await apiSend<{ secret: string; otpauthUri: string }>("POST", "/auth/mfa/enrol/begin", { password, enrolmentToken: token });
      if (!res.ok) return fail(res);
      setEnrolmentToken(token);
      setSetup(res.data);
      setStep("scan");
    });
  };

  const confirm = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const code = new FormData(e.currentTarget).get("code");
    return run(async () => {
      const res = await apiSend<{ recoveryCodes: string[] }>("POST", "/auth/mfa/enrol/confirm", { code, enrolmentToken });
      if (!res.ok) return fail(res);
      setCodes(res.data.recoveryCodes);
      setStep("recovery");
    });
  };

  const verify = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    return run(async () => {
      const body = useRecovery ? { recoveryCode: form.get("recoveryCode") } : { code: form.get("code") };
      const res = await apiSend("POST", "/auth/mfa/verify", body);
      if (!res.ok) return fail(res);
      router.replace("/");
      router.refresh();
    });
  };

  if (step === "password") {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Set up your authenticator</h1>
        <p className="text-text-secondary">Staff accounts require a time-based one-time code. To start, confirm your password and enter the enrolment code an administrator gave you (it works once and expires after 24 hours).</p>
        <form onSubmit={begin} className="space-y-4">
          <Field id="password" name="password" type="password" label="Password" autoComplete="current-password" required />
          <Field id="enrolmentToken" name="enrolmentToken" label="Enrolment code" autoComplete="off" spellCheck={false} required hint="Ask the person who runs the system for a new code if yours is missing or expired." />
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" disabled={busy} className="w-full">Continue</Button>
        </form>
      </>
    );
  }

  if (step === "scan" && setup) {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Add Frixel Admin to your authenticator</h1>
        <Card className="space-y-3">
          <p className="text-sm text-text-secondary">Scan this code with your authenticator app, or enter the setup key below.</p>
          {qrDataUrl ? (
            // A data: URL generated above; next/image adds nothing for it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={qrDataUrl} alt="QR code for adding Frixel Admin to your authenticator app" width={240} height={240} className="mx-auto size-60 rounded bg-white [image-rendering:pixelated]" />
          ) : null}
          <p className="text-sm text-text-secondary">Can&rsquo;t scan? In your authenticator app choose &ldquo;enter a setup key&rdquo;, then paste this key (time-based, 6 digits).</p>
          <p className="break-all rounded border border-border bg-surface-2 p-3 font-mono text-base tracking-wider" data-testid="totp-secret">{setup.secret}</p>
          <p className="text-sm"><a className="text-info underline" href={setup.otpauthUri}>Open in an authenticator on this device</a></p>
        </Card>
        <form onSubmit={confirm} className="space-y-4">
          <Field id="code" name="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required hint="Enter the code your app shows now." />
          {error ? <Alert>{error}</Alert> : null}
          <Button type="submit" disabled={busy} className="w-full">Verify and turn on</Button>
        </form>
      </>
    );
  }

  if (step === "recovery") {
    return (
      <>
        <h1 className="text-2xl font-semibold tracking-tight">Save your recovery codes</h1>
        <Alert tone="info">Each code works once if you lose your authenticator. They are shown only now and cannot be recovered.</Alert>
        <ul className="grid grid-cols-2 gap-2 rounded border border-border bg-surface-1 p-4 font-mono text-sm" data-testid="recovery-codes">
          {codes.map((code) => <li key={code}>{code}</li>)}
        </ul>
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} className="size-5 accent-[var(--color-accent)]" />
          I have stored these codes somewhere safe
        </label>
        <Button disabled={!saved} onClick={() => { router.replace("/"); router.refresh(); }} className="w-full">Continue to the console</Button>
      </>
    );
  }

  return (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">Enter your code</h1>
      <form onSubmit={verify} className="space-y-4">
        {useRecovery ? (
          <Field id="recoveryCode" name="recoveryCode" label="Recovery code" autoComplete="off" required hint="One of the codes you saved at setup. Each works once." />
        ) : (
          <Field id="code" name="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required />
        )}
        {error ? <Alert>{error}</Alert> : null}
        <Button type="submit" disabled={busy} className="w-full">Verify</Button>
        <button type="button" onClick={() => { setUseRecovery(!useRecovery); setError(null); }} className="min-h-11 text-sm text-info underline">
          {useRecovery ? "Use an authenticator code instead" : "Use a recovery code"}
        </button>
      </form>
    </>
  );
}
