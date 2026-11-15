"use client";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { draftStorageKey } from "@/lib/local-data";
import { routes } from "@/lib/routes";

/** A one-time pointer to Profile for the settings onboarding no longer asks about. Dismissal is remembered per account. */
export function ProfileTip({ userId }: { userId: string }) {
  const key = draftStorageKey(userId, "tip-profile");
  // Read from storage without an effect: the server snapshot says "dismissed", so nothing flashes before hydration.
  const subscribe = (cb: () => void) => { window.addEventListener("storage", cb); return () => window.removeEventListener("storage", cb); };
  const dismissed = useSyncExternalStore(subscribe, () => { try { return window.localStorage.getItem(key) === "1"; } catch { return true; } }, () => true);
  if (dismissed) return null;
  const dismiss = () => { try { window.localStorage.setItem(key, "1"); } catch { /* storage unavailable */ } window.dispatchEvent(new Event("storage")); };
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 rounded-lg border border-border p-3 text-sm text-text-secondary" data-testid="profile-tip">
      <span>Reading style, focus length and weekly target are in <Link href={routes.profileHref()} className="inline-flex min-h-11 items-center px-1 text-text-primary underline underline-offset-4">your profile</Link>.</span>
      <button type="button" onClick={dismiss} className="inline-flex min-h-11 items-center rounded-md px-3 text-text-primary hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">Got it</button>
    </p>
  );
}
