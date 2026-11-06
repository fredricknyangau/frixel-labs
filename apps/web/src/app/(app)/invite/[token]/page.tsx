import { InviteForm } from "@/features/auth/invite-form";

export const metadata = { title: "Accept your invite", robots: { index: false }, referrer: "no-referrer" };

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-12 focus:outline-none">
      <h1 className="text-h3 font-medium">Create your Academy account</h1>
      <p className="mt-3 max-w-md text-text-secondary">You were invited to the Frixel Academy pilot. Choose a password to finish.</p>
      <div className="mt-8"><InviteForm token={token} /></div>
    </main>
  );
}
