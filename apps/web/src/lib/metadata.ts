import type { Metadata } from "next";

/** Per-page metadata with a canonical URL (resolved against metadataBase in the root layout). */
export function pageMetadata({ path, title, description }: { path: string; title: string; description: string }): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: { title, description, url: path, type: "website", siteName: "Frixel Labs", locale: "en_US" },
  };
}
