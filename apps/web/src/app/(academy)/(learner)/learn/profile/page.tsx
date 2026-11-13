import { AboutForm } from "@/features/profile/about-form";
import { FeedbackList } from "@/features/profile/feedback-list";
import { DataSection, type PortfolioSummary } from "@/features/profile/data-section";
import { AccountSection } from "@/features/profile/account-section";
import { PreferencesForm } from "@/features/profile/preferences-form";
import { SummaryCard } from "@/features/profile/summary-card";
import { Section } from "@/features/profile/ui";
import { WindowsEditor } from "@/features/profile/windows-editor";
import { academyHref, academyUrl, hosts } from "@/config/hosts";
import { apiGet, unwrap } from "@/features/learn/session";
import type { FeedbackItem, Method, OwnSession, Prefs, Profile } from "@/features/study/types";

export const metadata = { title: "Profile", robots: { index: false } };
export const dynamic = "force-dynamic";

type PortfolioReply = { portfolio: null | { hidden: null | { reason: string; at: string }; slug: string; isPublic: boolean } };
/** Same rule as the portfolio page: the address is built on the server from the one host configuration (ADR-0016). */
const publicAddress = (slug: string) => { const href = academyHref(`/p/${slug}`); return hosts.mode === "host" ? href : `${academyUrl}${href}`; };

/** The learner's profile: who they are, how they study, when they study, their data and their account (ADR-0024). */
export default async function ProfilePage() {
  const [profile, prefs, methods, sessions, portfolio, feedback] = await Promise.all([
    apiGet<Profile>("/academy/me/profile"), apiGet<Prefs>("/academy/me/preferences"),
    apiGet<{ items: Method[] }>("/academy/methods"), apiGet<OwnSession[]>("/auth/sessions"),
    apiGet<PortfolioReply>("/academy/me/portfolio"), apiGet<{ items: FeedbackItem[]; nextCursor: string | null }>("/academy/me/feedback"),
  ]);
  const p = unwrap(profile, "/learn/profile") as Profile;
  const pr = unwrap(prefs, "/learn/profile") as Prefs;
  const pf = portfolio.ok ? portfolio.data.portfolio : null;
  const summary: PortfolioSummary = !pf ? { state: "none", publicUrl: null } : { state: pf.hidden ? "hidden" : pf.isPublic ? "public" : "private", publicUrl: publicAddress(pf.slug), hiddenReason: pf.hidden?.reason };
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 pb-16 pt-6 focus:outline-none medium:px-5 medium:pt-8">
      <div>
        <h1 className="text-[2rem] font-semibold leading-tight tracking-tight">Your profile</h1>
        <p className="mt-2 max-w-prose text-text-secondary">Only you can see this. Staff never read your profile or study times.</p>
      </div>
      <SummaryCard s={p.summary} />
      <Section id="about" title="About you"><AboutForm profile={p} /></Section>
      <Section id="preferences" title="Study preferences" intro="How long you focus, how often you aim to study, and how lessons look."><PreferencesForm prefs={pr} methods={methods.ok ? methods.data.items : []} timeZone={p.timeZone} /></Section>
      <Section id="times" title="Study times" intro="Pick the days and times you like to study."><WindowsEditor initial={p.windows} timeZone={p.timeZone} /></Section>
      <Section id="data" title="Portfolio and data"><div className="flex flex-col gap-8"><DataSection portfolio={summary} /><FeedbackList initial={feedback.ok ? feedback.data : { items: [], nextCursor: null }} /></div></Section>
      <Section id="account" title="Account"><AccountSection email={p.email} initialSessions={sessions.ok ? sessions.data : []} /></Section>
    </main>
  );
}
