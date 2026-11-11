/**
 * Builds the GET /admin/registry response from the typed registry (ADR-0021). Pure: the caller passes the
 * permissions its roles hold. Items the caller lacks are omitted (not greyed); an area left with no items
 * is omitted; the platform area is always first. Plain TypeScript.
 */
import { PLATFORM_AREA, PRODUCTS, type AreaDefinition, type AreaStage, type NavBadge, type ProductDefinition } from '../products.config.js';

export interface RegistryNavItem {
  key: string;
  label: string;
  href: string;
  available: boolean;
  unavailable_reason: string | null;
  badge: NavBadge | null;
}

export interface RegistryArea {
  id: 'platform' | 'academy' | 'site' | 'brand' | 'connect' | 'kukufiti';
  name: string;
  mono: string;
  stage: AreaStage;
  summary: string;
  base_path: string;
  nav: RegistryNavItem[];
}

function visibleNav(area: AreaDefinition, held: ReadonlySet<string>): RegistryNavItem[] {
  return area.nav
    .filter((n) => n.permission === null || held.has(n.permission))
    .map((n) => ({
      key: n.key,
      label: n.label,
      href: n.href,
      available: n.available,
      unavailable_reason: n.available ? null : n.unavailableReason,
      badge: n.badge,
    }));
}

export function buildRegistry(
  held: ReadonlySet<string>,
  products: readonly ProductDefinition[] = PRODUCTS,
  platform: AreaDefinition & { summary: string } = PLATFORM_AREA,
): { areas: RegistryArea[] } {
  const areas: RegistryArea[] = [];
  const platformNav = visibleNav(platform, held);
  if (platformNav.length > 0) {
    areas.push({ id: 'platform', name: platform.name, mono: platform.mono, stage: 'platform', summary: platform.summary, base_path: platform.basePath, nav: platformNav });
  }
  for (const p of products) {
    if (!p.area || p.stage === 'internal') continue;
    const nav = visibleNav(p.area, held);
    if (nav.length === 0) continue;
    areas.push({ id: p.id as RegistryArea['id'], name: p.area.name, mono: p.area.mono, stage: p.stage, summary: p.summary, base_path: p.area.basePath, nav });
  }
  return { areas };
}
