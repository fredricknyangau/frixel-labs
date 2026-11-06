import { PortfolioEditor } from "@/features/study/portfolio-editor";
import { academyUrl } from "@/config/hosts";
import { apiGet, unwrap } from "@/features/learn/session";

export const metadata = { title: "Portfolio", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function PortfolioPage() {
  const d = unwrap(await apiGet<Pick<React.ComponentProps<typeof PortfolioEditor>, "choices" | "portfolio">>("/academy/me/portfolio"), "/learn/portfolio") as Pick<React.ComponentProps<typeof PortfolioEditor>, "choices" | "portfolio">;
  return (
    <main id="main-content" tabIndex={-1} className="gutter mx-auto w-full max-w-3xl flex-1 py-8 focus:outline-none md:py-12">
      <h1 className="text-h2 font-medium text-balance">Your proof portfolio</h1>
      <p className="mt-3 max-w-prose text-text-secondary">Opt-in. Choose the work you want to show, then decide if and when it becomes public.</p>
      <div className="mt-8"><PortfolioEditor choices={d.choices} portfolio={d.portfolio} publicBase={academyUrl} /></div>
    </main>
  );
}
