import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/hosts";
import { caseStudies } from "@/features/work/content";

// Company site only. Academy URLs live in the Academy's own sitemap (ADR-0016).
const routes: string[] = ["/", "/services", "/company", "/contact", "/privacy", ...caseStudies.map((c) => `/work/${c.slug}`)];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((path) => ({
    url: `${siteUrl}${path === "/" ? "" : path}`,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
