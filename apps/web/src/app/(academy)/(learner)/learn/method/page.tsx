import { MethodBoard } from "@/features/study/method-board";
import type { Method, Prefs, Trial } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";

export const metadata = { title: "Learning method", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function MethodPage() {
  const [m, t, p] = await Promise.all([apiGet<{ items: Method[] }>("/academy/methods"), apiGet<{ items: Trial[] }>("/academy/me/method-trials"), apiGet<Prefs>("/academy/me/preferences")]);
  const methods = (unwrap(m, "/learn/method") as { items: Method[] }).items;
  const trials = (unwrap(t, "/learn/method") as { items: Trial[] }).items;
  const prefs = unwrap(p, "/learn/method") as Prefs;
  return <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-10"><MethodBoard methods={methods} trials={trials} defaultMethod={prefs.defaultMethod} /></main>;
}
