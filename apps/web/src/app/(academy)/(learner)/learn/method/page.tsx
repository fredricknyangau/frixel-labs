import { MethodBoard } from "@/features/study/method-board";
import { ToolLocked } from "@/features/learn/dashboard/tool-locked";
import type { Method, Prefs, Trial } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";
import { paths } from "@/lib/routes";

export const metadata = { title: "Learning method", robots: { index: false } };
export const dynamic = "force-dynamic";

type ToolLockedError = { tool: string; opensWhen: string; have: number; need: number };

export default async function MethodPage() {
  const [m, t, p] = await Promise.all([apiGet<{ items: Method[] }>("/academy/methods"), apiGet<{ items: Trial[] }>("/academy/me/method-trials"), apiGet<Prefs>("/academy/me/preferences")]);
  if (!t.ok && t.status === 403 && t.code === "tool_locked") {
    const s = t.details as ToolLockedError;
    return <main id="main-content" tabIndex={-1} className="fx-page"><ToolLocked title="The method trial" what="Try one study method for three sessions and compare your first-try quiz answers. It needs a few sessions first, so there is something to compare." state={{ open: false, opensWhen: s.opensWhen, have: s.have, need: s.need }} /></main>;
  }
  const methods = (unwrap(m, paths.method()) as { items: Method[] }).items;
  const trials = (unwrap(t, paths.method()) as { items: Trial[] }).items;
  const prefs = unwrap(p, paths.method()) as Prefs;
  return <main id="main-content" tabIndex={-1} className="fx-page"><MethodBoard methods={methods} trials={trials} defaultMethod={prefs.defaultMethod} /></main>;
}
