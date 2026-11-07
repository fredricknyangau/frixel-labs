import { JournalBoard } from "@/features/study/journal-board";
import type { JournalEntry, Session } from "@/features/study/types";
import { apiGet, unwrap } from "@/features/learn/session";

export const metadata = { title: "Journal", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function Journal() {
  const e = unwrap(await apiGet<{ items: JournalEntry[] }>("/academy/me/journal?limit=20"), "/learn/journal") as { items: JournalEntry[] };
  const s = unwrap(await apiGet<{ items: Session[] }>("/academy/me/sessions"), "/learn/journal") as { items: Session[] };
  return <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-6xl flex-1 py-8 focus:outline-none md:py-10"><JournalBoard entries={e.items} recap={s.items[0] ?? null} /></main>;
}
