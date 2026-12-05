import { redirect } from "next/navigation";
import { Alert } from "@/components/ui";
import { SignOutButton } from "@/components/sign-out-button";
import { ConsoleShell } from "@/components/console-shell";
import { ToastProvider } from "@/components/toast";
import { apiGet } from "@/lib/api";
import type { HomeResponse, Me, RegistryResponse } from "@/lib/types";

export type { Me };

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
        <h1 className="text-2xl font-semibold tracking-tight">
          {me.status === 403 ? "No admin access" : "Console unavailable"}
        </h1>
        <Alert>
          {me.status === 403
            ? "This account is not allowed to use the console."
            : "The server could not be reached. Try again in a moment."}
        </Alert>
        <SignOutButton />
      </main>
    );
  }

  const [registryRes, homeRes] = await Promise.all([
    apiGet<RegistryResponse>("/admin/registry"),
    apiGet<HomeResponse>("/admin/home"),
  ]);
  const areas = registryRes.ok ? registryRes.data.areas : [];
  const envLabel = process.env.ADMIN_ENV_LABEL || (process.env.NODE_ENV === "production" ? "PROD" : "DEV");

  return (
    <ToastProvider>
    <ConsoleShell
      user={me.data.user}
      permissions={me.data.permissions}
      areas={areas}
      badges={homeRes.ok ? homeRes.data.badges : {}}
      envLabel={envLabel}
    >
      {children}
    </ConsoleShell>
    </ToastProvider>
  );
}
