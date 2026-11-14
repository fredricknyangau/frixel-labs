import { DashboardTabs, type DashboardTab } from "./tabs";
import { ProfileTip } from "./profile-tip";
import { WindowLine } from "./week";
import type { DashboardHeaderData } from "./journey";

/**
 * The one header of the three dashboard tabs: date, greeting, goal, next study window, then the tab bar. It is identical on
 * Today, Progress and Journal, so the tabs do not jump when you switch. The page title of each tab is its own h2 below it.
 */
export function DashboardHeader({ h, active, journalLocked, tagline }: { h: DashboardHeaderData; active: DashboardTab; journalLocked: boolean; tagline: string }) {
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1.5">
          <p className="fx-mono-label text-fx-subtle">{h.dateLabel}</p>
          <h1 className="fx-title">
            {h.isNew ? `Karibu, ${h.first}.` : `Habari, ${h.first}.`} <span className="font-normal italic text-accent">{tagline}</span>
          </h1>
        </div>
        {h.goal && <p className="text-sm text-text-secondary" data-testid="learning-goal">Your goal: <span className="text-text-primary">{h.goal}</span></p>}
        {h.nextWindow && <WindowLine next={h.nextWindow} />}
      </div>
      <DashboardTabs active={active} journalLocked={journalLocked} />
      {h.userId && active === "today" && <ProfileTip userId={h.userId} />}
    </>
  );
}
