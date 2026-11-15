import { redirectLegacy } from "@/lib/legacy-redirect-page";
import { LEGACY_PATHS } from "@/lib/routes";

export const dynamic = "force-dynamic";

/** Old own-session address: forwards (308, query kept) to the own-session page. */
export default async function NewSession({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  redirectLegacy(`${LEGACY_PATHS.session}/new`, await searchParams);
}
