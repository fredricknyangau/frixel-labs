import type { RegistryArea } from "./types";

/**
 * Where an area's link goes. It comes from the registry only: the first nav item that is available.
 * An area with no available page (for example the Website while it is not collecting) has no link, so the
 * console never links to a page that answers 404. The platform area always has Home.
 */
export function areaHref(area: RegistryArea): string | null {
  return area.nav.find((item) => item.available)?.href ?? null;
}
