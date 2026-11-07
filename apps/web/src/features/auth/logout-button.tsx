"use client";

import { useRouter } from "next/navigation";
import { apiSend } from "@/lib/client-api";

export function LogoutButton({ className, children, label }: { className?: string; children?: React.ReactNode; label?: string } = {}) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={async () => {
        await apiSend("POST", "/auth/logout");
        router.replace("/login");
        router.refresh();
      }}
      aria-label={label}
      className={className ?? "inline-flex min-h-11 items-center rounded-full px-3 text-sm text-text-secondary hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"}
    >
      {children ?? "Sign out"}
    </button>
  );
}
