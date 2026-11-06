import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/contact";
import { caseStudies } from "@/features/work/content";

const routes: string[] = ["/", "/services", "/academy", "/company", "/contact", "/privacy", ...caseStudies.map((c) => `/work/${c.slug}`)];

export default function sitemap(): MetadataRoute.Sitemap {
  return routes.map((path) => ({
    url: `${siteUrl}${path === "/" ? "" : path}`,
    changeFrequency: "monthly",
    priority: path === "/" ? 1 : 0.7,
  }));
}
