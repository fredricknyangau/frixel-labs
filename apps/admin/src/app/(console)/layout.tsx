import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { ConsoleNav } from "@/components/console-nav";
import { SignOutButton } from "@/components/sign-out-button";
import { apiGet } from "@/lib/api";

export interface Me {
  user: { id: string; email: string; displayName: string; roles: string[] };
  permissions: string[];
}

/**
 * The console gate. Asks the API who the caller is before rendering ANYTHING, and sends
 * them to the right step. Hiding links is convenience only: the API authorises every call.
 */
export default async function ConsoleLayout({ children }: { children: React.ReactNode }) {
  const me = await apiGet<Me>("/admin/me");
  if (!me.ok) {
    if (me.status === 401 && me.code === "mfa_required") redirect("/mfa");
    if (me.status === 401) redirect("/sign-in");
    return (
      <main id="main" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-4">
        <h1 className="text-2xl font-semibold tracking-tight">{me.status === 403 ? "No admin access" : "Console unavailable"}</h1>
        <Alert>{me.status === 403 ? "This account is not allowed to use the console." : "The server could not be reached. Try again in a moment."}</Alert>
        <SignOutButton />
      </main>
    );
  }

  return (
    <div className="min-h-dvh md:grid md:grid-cols-[240px_1fr]">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-10 focus:rounded focus:bg-accent focus:px-3 focus:py-2 focus:text-black">Skip to content</a>
      <aside className="flex flex-col gap-6 border-b border-border bg-surface-1 p-4 md:min-h-dvh md:border-b-0 md:border-r">
        <p className="px-3 font-mono text-sm tracking-wide">FRIXEL ADMIN</p>
        <ConsoleNav permissions={me.data.permissions} />
        <div className="mt-auto space-y-3 px-3">
          <p className="break-all text-sm text-text-secondary">{me.data.user.email}</p>
          <SignOutButton />
        </div>
      </aside>
      <main id="main" className="p-4 md:p-8">{children}</main>
    </div>
  );
}
