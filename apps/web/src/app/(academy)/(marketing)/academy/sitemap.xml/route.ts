import { academyHref, hosts } from "@/config/hosts";
import { apiGet } from "@/lib/api";

// Academy-only sitemap, served at /sitemap.xml on the Academy host (rewritten by the proxy).
export const dynamic = "force-dynamic";

type List = { items: { slug: string }[] };
const abs = (path: string) => new URL(academyHref(path), hosts.academyUrl).href;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

export async function GET() {
  const paths = ["/", "/request-access", "/privacy"];
  // Published catalogue pages. If the API is unreachable we still serve the static URLs.
  const [p, c] = await Promise.all([apiGet<List>("/catalogue/paths?limit=100"), apiGet<List>("/catalogue/courses?limit=100")]);
  if (p.ok) paths.push(...p.data.items.map((x) => `/paths/${x.slug}`));
  if (c.ok) paths.push(...c.data.items.map((x) => `/courses/${x.slug}`));
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((x) => `  <url><loc>${esc(abs(x))}</loc></url>`).join("\n")}\n</urlset>\n`;
  return new Response(body, { headers: { "Content-Type": "application/xml; charset=utf-8" } });
}
