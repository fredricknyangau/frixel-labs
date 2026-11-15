import { redirectLegacy } from "@/lib/legacy-redirect-page";
import { LEGACY_PATHS } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Old session address: forwards (308, query kept; ?own=1 becomes the running own session). */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirectLegacy(LEGACY_PATHS.plan, await searchParams);
}
