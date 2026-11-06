import type { Metadata } from "next";
import { academyHref, academyUrl } from "@/config/hosts";

/** Per-page metadata with a canonical URL (resolved against metadataBase in the root layout). */
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website", siteName: "Frixel Labs", locale: "en_US" },
  };
}

/**
 * Academy pages: the canonical URL is ALWAYS the Academy's public (clean) URL, built from
 * config, even when the page is reached through its internal /academy/... path.
 */
export function academyMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  const canonical = new URL(academyHref(path), academyUrl).href;
  return {
    title,
    description,
    alternates: { canonical },
    openGraph: { title, description, url: canonical, type: "website", siteName: "Frixel Academy", locale: "en_US" },
  };
}
