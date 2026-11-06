import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell, Highlight } from "@/components/academy/auth-shell";
import { academyHref } from "@/config/hosts";
import { LoginForm } from "@/features/auth/login-form";
import { apiGet } from "@/lib/api";
import { safeNext } from "@/lib/safe-next";

export const metadata = { title: "Sign in", robots: { index: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; created?: string }> }) {
  const sp = await searchParams;
  const next = safeNext(sp.next);
  if ((await apiGet("/auth/me")).ok) redirect(next);
  return (
    <AuthShell eyebrow="Frixel Academy" title={<>Pick up where you <Highlight>left off</Highlight>.</>} intro="Sign in to continue your lessons, quizzes and capstone." notes={["Access is by invitation during the pilot."]}>
      {sp.created && <p role="status" className="mb-5 rounded-lg border border-success/50 bg-success/10 px-3 py-2 text-sm">Account created. You can sign in now.</p>}
      <h2 className="mb-4 text-lg font-medium">Sign in</h2>
      <LoginForm next={next} />
      <p className="mt-6 text-sm text-text-secondary">No account? <Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={academyHref("/request-access")}>Request access</Link></p>
    </AuthShell>
  );
}
