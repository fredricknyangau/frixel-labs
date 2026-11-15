import { OnboardingForm } from "@/features/study/onboarding-form";
import type { Prefs, Profile } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";
import { paths } from "@/lib/routes";

export const metadata = { title: "Welcome", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Welcome() {
  const [prefsRes, profileRes] = await Promise.all([apiGet<Prefs>("/academy/me/preferences"), apiGet<Profile>("/academy/me/profile")]);
  const prefs = unwrap(prefsRes, paths.welcome()) as Prefs;
  return (
    <main id="main-content" tabIndex={-1} className="fx-page">
      <OnboardingForm initial={prefs} initialGoal={profileRes.ok ? profileRes.data.learningGoal : ""} />
    </main>
  );
}
