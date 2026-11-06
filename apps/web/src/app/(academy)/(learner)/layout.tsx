import Link from "next/link";
import { LearnerHeader } from "@/components/academy/learner-header";
import { siteHref } from "@/config/hosts";
import { apiGet } from "@/lib/api";
import { StudyNav } from "@/features/study/study-nav";
import type { Prefs } from "@/features/study/types";

/** Compact learner shell: no marketing footer, no marketing nav. The .study wrapper carries the saved paper theme and Plain reading. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const prefs = await apiGet<Prefs>("/academy/me/preferences"); // 401 on login/invite pages => defaults, no nav
  const p = prefs.ok ? prefs.data : null;
  return (
    <div className="study flex min-h-screen flex-1 flex-col" data-paper={p?.paperTheme ?? "cream"} data-plain={p?.plainReading ? "true" : "false"}>
      <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[80] focus:inline-flex focus:h-11 focus:items-center focus:rounded-full focus:bg-accent focus:px-5 focus:text-sm focus:font-medium focus:text-canvas">
        Skip to content
      </a>
      <LearnerHeader />
      {p && <StudyNav />}
      {children}
      <footer className="gutter mx-auto w-full max-w-6xl border-t border-border/60 py-4 text-sm">
        <Link href={siteHref("/")} className="inline-flex min-h-11 items-center text-text-secondary underline-offset-4 hover:text-text-primary hover:underline">← Back to Frixel Labs</Link>
      </footer>
    </div>
  );
}
