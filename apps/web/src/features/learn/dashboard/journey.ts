import "server-only";
import { redirect } from "next/navigation";
import { groupModules, type ModuleRow } from "@/features/learn/modules";
import { apiGet, unwrap } from "@/features/learn/session";
import type { Dashboard } from "@/features/learn/types";
import type { MapLesson, Overview, PathMap, Prefs, Profile, Unlocks, Week } from "@/features/study/types";
import { paths } from "@/lib/routes";
import { dashboardApiPath } from "@/lib/api-paths";

/** Everything closed: what the pages show if the unlocks read fails (never open a tool on an error). */
export const CLOSED: Unlocks = {
  journal: { open: false, opensWhen: "Opens after your first study session", have: 0, need: 1 },
  review: { open: false, opensWhen: "Opens after your first quiz", have: 0, need: 1 },
  method: { open: false, opensWhen: "Opens after three study sessions", have: 0, need: 3 },
};

export type Journey = DashboardHeaderData & {
  d: Dashboard; prefs: Prefs; week: Week | null; ov: Overview | null; unlocks: Unlocks; 
  course: PathMap["courses"][number] | undefined; capstone: PathMap["capstone"]; modules: ModuleRow[];
  /** The module the learner is in now: the one holding the next lesson, else the first one not done. */
  current: ModuleRow | undefined; nextLesson: MapLesson | undefined; step: number;
};


/** What the three dashboard tabs (Today, Progress, Journal) show above their tab bar: the date, a greeting, the goal and the next study window. */
export type DashboardHeaderData = { dateLabel: string; first: string; isNew: boolean; goal: string; userId: string | null; nextWindow: Week["nextWindow"] | null };
type MeRes = Awaited<ReturnType<typeof apiGet<{ user: { id: string; displayName: string } | null }>>>;

function buildHeader(me: MeRes, week: Week | null, ov: Overview | null, goal: string): DashboardHeaderData {
  const first = (me.ok ? me.data.user?.displayName : "")?.split(/\s+/)[0] || "there";
  const now = ov ? new Date(ov.today) : new Date();
  const zone = week?.timeZone ?? "Africa/Nairobi";
  const dateLabel = `${now.toLocaleDateString("en-GB", { weekday: "long", timeZone: zone })} · ${now.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: zone })}`.toUpperCase();
  return { dateLabel, first, goal, isNew: !ov || (ov.sessionsCompleted === 0 && ov.lessonsDone === 0), userId: me.ok ? me.data.user?.id ?? null : null, nextWindow: week?.nextWindow ?? null };
}

/** Just the header reads, for tabs that do not need the whole journey (Journal). Unlike the journey it never redirects: the Journal page has always been reachable on its own, and every read here degrades to a default. */
export async function loadDashboardHeader(): Promise<DashboardHeaderData> {
  const [me, weekRes, ovRes, profRes] = await Promise.all([
    apiGet<{ user: { id: string; displayName: string } | null }>("/auth/me"), apiGet<Week>("/academy/me/week"), apiGet<Overview>("/academy/me/overview"), apiGet<Profile>("/academy/me/profile"),
  ]);
  return buildHeader(me, weekRes.ok ? weekRes.data : null, ovRes.ok ? ovRes.data : null, profRes.ok ? profRes.data.learningGoal : "");
}

/** The reads behind Today and Progress (journey v2). One place, so both pages agree on "the next step". */
export async function loadJourney(here: string): Promise<Journey> {
  const d = unwrap(await apiGet<Dashboard>(dashboardApiPath()), here) as Dashboard;
  const prefs = unwrap(await apiGet<Prefs>("/academy/me/preferences"), here) as Prefs;
  if (!prefs.onboardingCompleted) redirect(paths.welcome());
  const [me, weekRes, ovRes, unRes, mapRes, profRes] = await Promise.all([
    apiGet<{ user: { id: string; displayName: string } | null }>("/auth/me"), apiGet<Week>("/academy/me/week"), apiGet<Overview>("/academy/me/overview"),
    apiGet<Unlocks>("/academy/me/unlocks"), d.path ? apiGet<PathMap>(`/academy/me/paths/${d.path.slug}/map`) : Promise.resolve(null), apiGet<Profile>("/academy/me/profile"),
  ]);
  const week = weekRes.ok ? weekRes.data : null;
  const ov = ovRes.ok ? ovRes.data : null;
  const map = mapRes?.ok ? mapRes.data : null;
  const course = map?.courses.find((c) => c.enrolled && !c.optional && c.lessons.length > 0) ?? map?.courses.find((c) => c.enrolled && c.lessons.length > 0);
  const modules = course ? groupModules(course.lessons) : [];
  const nextLesson = week?.next ? course?.lessons.find((l) => l.id === week.next!.lessonId) : undefined;
  const current = (nextLesson && modules.find((m) => m.lessons.some((l) => l.id === nextLesson.id))) ?? modules.find((m) => m.status !== "done");
  const step = current && nextLesson ? current.lessons.findIndex((l) => l.id === nextLesson.id) + 1 : 0;

  const header = buildHeader(me, week, ov, profRes.ok ? profRes.data.learningGoal : "");
  return {
    d, prefs, week, ov, unlocks: unRes.ok ? unRes.data : CLOSED, ...header,
    course, capstone: map?.capstone ?? null, modules, current, nextLesson, step,
  };
}
