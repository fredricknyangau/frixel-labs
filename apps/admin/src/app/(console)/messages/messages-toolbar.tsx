"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useToast } from "@/components/toast";
import { Button } from "@/components/ui";
import { apiSend } from "@/lib/client-api";

type Channel = "email" | "telegram";
type TestResult = { channel: Channel; status: "sent" | "queued" | "failed" | "not_configured"; error: string | null };

/** Sends one test message through the real provider and shows its result. Audited and throttled (5 per 10 minutes) by the API. */
export function MessagesToolbar() {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState<Channel | null>(null);
  const [result, setResult] = useState<string>("");

  async function test(channel: Channel) {
    setBusy(channel);
    setResult("");
    const res = await apiSend<TestResult>("POST", "/admin/messages/test", { channel });
    setBusy(null);
    const name = channel === "email" ? "email" : "Telegram";
    let text: string;
    let tone: "ok" | "bad" | "info" = "bad";
    if (!res.ok) text = res.status === 429 ? "Too many tests. Try again in a few minutes." : res.status === 403 ? "You cannot send test messages." : `The test ${name} could not be sent.`;
    else if (res.data.status === "sent") {
      text = channel === "email" ? "Test email sent. Check the Frixel Gmail inbox." : "Test Telegram sent. Check your phone.";
      tone = "ok";
    } else if (res.data.status === "not_configured") {
      text = `${channel === "email" ? "Email" : "Telegram"} isn't set up on this server.`;
      tone = "info";
    } else text = `The test ${name} did not go through${res.data.error ? ` (${res.data.error})` : ""}. It will be retried.`;
    setResult(text);
    toast(text, tone);
    router.refresh();
  }

  return (
    <div className="flex flex-wrap items-center gap-3" role="group" aria-label="Test messages">
      <Button variant="secondary" disabled={busy !== null} onClick={() => test("email")}>{busy === "email" ? "Sending…" : "Send test email"}</Button>
      <Button variant="secondary" disabled={busy !== null} onClick={() => test("telegram")}>{busy === "telegram" ? "Sending…" : "Send test Telegram"}</Button>
      <p role="status" className="m-0 text-xs text-text-secondary" data-testid="test-result">{result}</p>
    </div>
  );
}
