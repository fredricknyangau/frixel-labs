import type { MetadataRoute } from "next";
import { hosts, siteUrl } from "@/config/hosts";
import { paths } from "@/lib/routes";

export default function robots(): MetadataRoute.Robots {
  return {
    // PATH mode: the learner app shares this host, so keep it out of search. In HOST mode
    // those paths redirect to the Academy host and the Academy's own robots.txt applies.
    rules: { userAgent: "*", allow: "/", ...(hosts.mode === "path" ? { disallow: [paths.learn(), "/login", "/invite"] } : {}) },
    sitemap: [`${siteUrl}/sitemap.xml`, ...(hosts.mode === "path" ? [`${siteUrl}/academy/sitemap.xml`] : [])],
  };
}
