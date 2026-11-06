import { OnboardingForm } from "@/features/study/onboarding-form";
import type { Prefs } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";

export const metadata = { title: "Welcome", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Welcome() {
  const prefs = unwrap(await apiGet<Prefs>("/academy/me/preferences"), "/learn/welcome") as Prefs;
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-12">
      <OnboardingForm initial={prefs} />
    </main>
  );
}
