import { JournalBoard } from "@/features/study/journal-board";
import type { JournalEntry, Session, Unlocks } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";
import { CLOSED, loadDashboardHeader } from "@/features/learn/dashboard/journey";
import { DashboardHeader } from "@/features/learn/dashboard/header";
import { ToolLocked } from "@/features/learn/dashboard/tool-locked";
import { paths } from "@/lib/routes";

export const metadata = { title: "Journal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Journal() {
  const u = await apiGet<Unlocks>("/academy/me/unlocks");
  const unlocks = (u.ok ? u.data : CLOSED) as Unlocks;
  if (!u.ok) unwrap(u, paths.journal());
  const h = await loadDashboardHeader();
  const tagline = "Your private notes.";
  if (!unlocks.journal.open) {
    return (
      <main id="main-content" tabIndex={-1} className="fx-page gap-6">
        <DashboardHeader h={h} active="journal" journalLocked tagline={tagline} />
        <ToolLocked title="Your journal" what="A private notebook: what clicked, what is still fuzzy, and what you will do next time. Only you can read it." state={unlocks.journal} as="h2" />
      </main>
    );
  }
  const e = unwrap(await apiGet<{ items: JournalEntry[] }>("/academy/me/journal?limit=20"), paths.journal()) as { items: JournalEntry[] };
  const s = unwrap(await apiGet<{ items: Session[] }>("/academy/me/sessions"), paths.journal()) as { items: Session[] };
  return (
    <main id="main-content" tabIndex={-1} className="fx-page gap-6">
      <DashboardHeader h={h} active="journal" journalLocked={false} tagline={tagline} />
      <JournalBoard entries={e.items} recap={s.items[0] ?? null} />
    </main>
  );
}
