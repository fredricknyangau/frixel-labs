/**
 * The product and admin-area registry (ADR-0021, extending Admin v1 slice 4): a typed config file, not a
 * database table. It lists what Frixel builds or runs and nothing aspirational (AGENTS.md section 1).
 * `stage` is a statement by the maintainer. Platform imports no other module, so permissions are plain
 * strings here; a test in the admin module checks that every one is a real permission.
 */
export type ProductStage = 'live' | 'pilot' | 'pre_launch' | 'internal';
export type AreaStage = 'platform' | 'live' | 'pilot' | 'pre_launch';
export type NavBadge = 'pending_requests' | 'submissions_awaiting' | 'new_leads';

export interface NavItemDefinition {
  key: string;
  label: string;
  href: string;
  /** Permission the caller needs to see this item; null = any verified staff member. */
  permission: string | null;
  /** false = shown greyed with `unavailableReason`. */
  available: boolean;
  unavailableReason: string | null;
  /** The count itself is served by GET /admin/home, not by the registry. */
  badge: NavBadge | null;
}

export interface AreaDefinition {
  name: string;
  /** One character for the switcher square. */
  mono: string;
  basePath: string;
  nav: readonly NavItemDefinition[];
}

export interface ProductDefinition {
  id: 'academy' | 'site' | 'brand' | 'connect' | 'kukufiti' | 'admin';
  name: string;
  stage: ProductStage;
  summary: string;
  /** Which configured health URL to ping, or null when the product has no health endpoint. */
  health: 'academy' | 'site' | null;
  /** The console area this product opens; null for the internal admin console row (not an area). */
  area: AreaDefinition | null;
  /** Where people reach it. Interim Vercel URLs until frixellabs.com exists (Fred, 2026-11-08); null when there is none. */
  publicUrl: string | null;
}

type NavExtra = Partial<Pick<NavItemDefinition, 'available' | 'unavailableReason' | 'badge'>>;

const item = (key: string, label: string, href: string, permission: string | null, extra: NavExtra = {}): NavItemDefinition => ({
  key,
  label,
  href,
  permission,
  available: true,
  unavailableReason: null,
  badge: null,
  ...extra,
});

/** A nav item that exists in the design but has nothing behind it yet. */
const later = (key: string, label: string, href: string, reason: string): NavItemDefinition =>
  item(key, label, href, 'platform.products:read', { available: false, unavailableReason: reason });

export const PRODUCTS: readonly ProductDefinition[] = [
  {
    id: 'academy',
    name: 'Frixel Academy',
    stage: 'pilot',
    summary: 'Invite-only developer academy: learner app and API (apps/web, apps/api).',
    health: 'academy',
    publicUrl: 'https://frixellabs.vercel.app/academy',
    area: {
      name: 'Academy',
      mono: 'A',
      basePath: '/academy',
      nav: [
        item('overview', 'Overview', '/academy', 'academy.learners:read'),
        item('requests', 'Access requests', '/academy/requests', 'academy.requests:read', { badge: 'pending_requests' }),
        item('invites', 'Invites', '/academy/invites', 'academy.invites:read'),
        item('learners', 'Learners', '/academy/learners', 'academy.learners:read'),
        item('courses', 'Courses', '/academy/courses', 'academy.catalogue:read'),
        item('learning', 'Learning', '/academy/learning', 'academy.insights:read'),
        item('submissions', 'Submissions', '/academy/submissions', 'academy.submissions:read', { badge: 'submissions_awaiting' }),
        item('capstones', 'Capstones', '/academy/capstones', 'academy.catalogue:read'),
        item('feedback', 'Feedback', '/academy/feedback', 'academy.feedback:read'),
        item('portfolios', 'Portfolios', '/academy/portfolios', 'academy.portfolios:read'),
        item('content', 'Content', '/academy/content', 'academy.catalogue:read'),
      ],
    },
  },
  {
    id: 'site',
    name: 'Company website',
    stage: 'live',
    summary: 'frixellabs.com marketing site (apps/web, company host).',
    health: 'site',
    publicUrl: 'https://frixellabs.vercel.app',
    area: {
      name: 'Website',
      mono: 'W',
      basePath: '/site',
      nav: [item('leads', 'Leads', '/site/leads', 'site.leads:read', { badge: 'new_leads' })],
    },
  },
  {
    id: 'brand',
    name: 'Brand',
    stage: 'live',
    summary: 'Brand assets and visual reference (docs/05-design).',
    health: null,
    publicUrl: null,
    area: { name: 'Brand', mono: 'B', basePath: '/brand', nav: [item('assets', 'Assets & tokens', '/brand', null)] },
  },
  {
    id: 'connect',
    name: 'Frixel Connect',
    stage: 'pre_launch',
    summary: 'Built, not in use yet: no tenants.',
    health: null,
    publicUrl: null,
    area: {
      name: 'Frixel Connect',
      mono: 'C',
      basePath: '/connect',
      nav: [
        item('overview', 'Overview', '/connect', 'platform.products:read'),
        later('tenants', 'Tenants', '/connect/tenants', 'after first tenant'),
        later('payments', 'Payments', '/connect/payments', 'after first tenant'),
        later('routers', 'Routers', '/connect/routers', 'after first tenant'),
      ],
    },
  },
  {
    id: 'kukufiti',
    name: 'KukuFiti',
    stage: 'pre_launch',
    summary: 'Built, not in use yet: no farms.',
    health: null,
    publicUrl: null,
    area: {
      name: 'KukuFiti',
      mono: 'K',
      basePath: '/kukufiti',
      nav: [
        item('overview', 'Overview', '/kukufiti', 'platform.products:read'),
        later('farms', 'Farms', '/kukufiti/farms', 'after first farm'),
        later('flocks', 'Flocks', '/kukufiti/flocks', 'after first farm'),
      ],
    },
  },
  { id: 'admin', name: 'Admin console', stage: 'internal', summary: 'This console (apps/admin). Its backend is the API checked under Frixel Academy.', health: null, area: null, publicUrl: null },
];

/** The fixed platform area. Always first in the registry response. */
export const PLATFORM_AREA: AreaDefinition & { summary: string } = {
  name: 'Frixel Labs',
  mono: 'F',
  summary: 'Company-wide: products, team, audit log and your own settings.',
  basePath: '/',
  nav: [
    item('home', 'Home', '/', null),
    item('products', 'Products', '/products', 'platform.products:read'),
    item('team', 'Team & access', '/team', 'identity.staff:read'),
    item('people', 'People', '/people', 'platform.people:read'),
    item('audit', 'Audit log', '/audit', 'platform.audit:read'),
    item('messages', 'Messages', '/messages', 'platform.messages:read'),
    item('settings', 'Settings', '/settings', null),
  ],
};
