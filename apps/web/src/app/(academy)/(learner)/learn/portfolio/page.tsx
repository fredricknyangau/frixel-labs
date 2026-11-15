import { PortfolioEditor } from "@/features/study/portfolio-editor";
import { academyHref, academyUrl, hosts } from "@/config/hosts";
import { apiGet, unwrap } from "@/features/learn/session";
import type { PathMap } from "@/features/study/types";
import type { Dashboard } from "@/features/learn/types";
import { paths, routes } from "@/lib/routes";
import { dashboardApiPath } from "@/lib/api-paths";

export const metadata = { title: "Portfolio", robots: { index: false } };
export const dynamic = "force-dynamic";

type Data = Pick<React.ComponentProps<typeof PortfolioEditor>, "choices" | "portfolio">;

/** The public address, built here from the ONE host configuration (ADR-0016): absolute in both host and path mode. */
const publicAddress = (slug: string) => { const href = academyHref(`/p/${slug}`); return hosts.mode === "host" ? href : `${academyUrl}${href}`; };

export default async function PortfolioPage() {
  const d = unwrap(await apiGet<Data>("/academy/me/portfolio"), paths.portfolio()) as Data;
  // "Start your capstone" goes to the learner's capstone; the roadmap is the safe fallback.
  const dash = await apiGet<Dashboard>(dashboardApiPath());
  const map = dash.ok && dash.data.path ? await apiGet<PathMap>(`/academy/me/paths/${dash.data.path.slug}/map`) : null;
  const capstone = map?.ok ? map.data.capstone : null;
  return (
    <main id="main-content" tabIndex={-1} className="fx-page fx-page-narrow gap-6">
      <div>
        <h1 className="fx-title">Your proof portfolio</h1>
        <p className="mt-2 max-w-prose text-text-secondary">Opt-in. Choose the work you want to show, then decide if and when it becomes public.</p>
      </div>
      <PortfolioEditor choices={d.choices} portfolio={d.portfolio} publicUrl={d.portfolio ? publicAddress(d.portfolio.slug) : null} capstoneHref={capstone ? routes.capstoneHref(capstone.slug) : routes.mapHref()} />
    </main>
  );
}
