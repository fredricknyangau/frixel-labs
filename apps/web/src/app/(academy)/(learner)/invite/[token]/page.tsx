import Link from "next/link";
import { AuthShell, Highlight } from "@/components/academy/auth-shell";
import { academyHref } from "@/config/hosts";
import { InviteForm } from "@/features/auth/invite-form";
import { SignedInNotice } from "@/features/auth/signed-in-notice";
import { apiGet } from "@/lib/api";

export const metadata = { title: "Accept your invite", robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const me = await apiGet<{ user: { displayName: string } | null }>("/auth/me");
  const user = me.ok ? me.data.user : null;
  return (
    <AuthShell eyebrow="Academy pilot invitation" title={<>Create your <Highlight>Academy account</Highlight>.</>} intro="You were invited to the Frixel Academy pilot. Choose a password to finish." notes={["Use at least 12 characters; a few random words work well.", "An invite link works once and expires. If it fails, ask for a new one."]}>
      {user ? <SignedInNotice mode="invite" displayName={user.displayName} /> : (<>
        <h2 className="mb-4 text-lg font-medium">Your details</h2>
        <InviteForm token={token} />
      </>)}
      <p className="mt-6 text-sm text-text-secondary">Already have an account? <Link className="inline-flex min-h-11 items-center text-text-primary underline underline-offset-4" href={academyHref("/login")}>Sign in</Link></p>
    </AuthShell>
  );
}
