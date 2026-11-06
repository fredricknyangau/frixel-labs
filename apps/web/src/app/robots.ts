import type { MetadataRoute } from "next";
import { siteUrl } from "@/config/contact";

export default function robots(): MetadataRoute.Robots {
  return {
    // The learner app and auth pages hold no public content.
    rules: { userAgent: "*", allow: "/", disallow: ["/learn", "/login", "/invite"] },
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
