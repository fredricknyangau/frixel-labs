import { redirect } from "next/navigation";
import { LoginForm } from "@/features/auth/login-form";
import { apiGet } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; created?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if ((await apiGet("/auth/me")).ok) redirect(next);
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-12 focus:outline-none">
      <h1 className="text-h3 font-medium">Sign in to Frixel Academy</h1>
      <p className="mt-3 max-w-md text-text-secondary">Access is by invitation during the pilot.</p>
      {sp.created && <p role="status" className="mt-4 max-w-md rounded-lg border border-border bg-surface-1 px-3 py-2 text-sm">Account created. You can sign in now.</p>}
      <div className="mt-8"><LoginForm next={next} /></div>
    </main>
  );
}
