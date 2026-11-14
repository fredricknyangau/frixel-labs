import { OwnSessionForm } from "@/features/learn/session-flow/own-session-form";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Method, Prefs, Week } from "@/features/study/types";

export const metadata = { title: "Start my own session", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function NewSession() {
  const [weekRes, prefsRes, methodsRes] = await Promise.all([apiGet<Week>("/academy/me/week"), apiGet<Prefs>("/academy/me/preferences"), apiGet<{ items: Method[] }>("/academy/methods")]);
  const prefs = unwrap(prefsRes, "/learn/session/new") as Prefs;
  const next = weekRes.ok && weekRes.data.next ? { lessonId: weekRes.data.next.lessonId, label: `${weekRes.data.next.code ? `${weekRes.data.next.code} ` : ""}${weekRes.data.next.title}` } : null;
  const mins = prefs.focusMinutes <= 25 ? 25 : prefs.focusMinutes <= 50 ? 50 : 75;
  return (
    <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow gap-6">
      <div>
        <h1 className="fx-title">Start my own session</h1>
        <p className="mt-2 max-w-prose text-text-secondary">Choose what to study and for how long. You still plan, focus, check and reflect, in that order.</p>
      </div>
      <section className="fx-card"><OwnSessionForm next={next} methods={methodsRes.ok ? methodsRes.data.items : []} defaultMinutes={mins} /></section>
    </main>
  );
}
