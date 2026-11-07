import { academyHref, hosts } from "@/config/hosts";

// Served at /robots.txt on the Academy host. The learner app holds no public content.
export function GET() {
  const sitemap = new URL(hosts.mode === "host" ? academyHref("/sitemap.xml") : "/academy/sitemap.xml", hosts.academyUrl).href;
  const body = `User-agent: *\nAllow: /\nDisallow: /learn\nDisallow: /login\nDisallow: /invite\n\nSitemap: ${sitemap}\n`;
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
