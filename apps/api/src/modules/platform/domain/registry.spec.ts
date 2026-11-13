import { describe, expect, it } from 'vitest';
import { buildRegistry } from './registry.js';
import { PRODUCTS, PLATFORM_AREA } from '../products.config.js';

const ids = (held: string[]) => buildRegistry(new Set(held)).areas.map((a) => a.id);
const nav = (held: string[], area: string) => buildRegistry(new Set(held)).areas.find((a) => a.id === area)?.nav.map((n) => n.key);

const ADMIN = ['academy.requests:read', 'academy.invites:read', 'academy.learners:read', 'academy.submissions:read', 'academy.catalogue:read', 'academy.insights:read', 'academy.feedback:read', 'academy.portfolios:read', 'platform.people:read', 'identity.staff:read', 'platform.audit:read', 'platform.products:read', 'platform.messages:read', 'site.leads:read'];
const INSTRUCTOR = ['academy.learners:read', 'academy.submissions:read', 'academy.catalogue:read', 'academy.insights:read'];

describe('buildRegistry', () => {
  it('admin sees every area, platform first, internal admin product is not an area', () => {
    expect(ids(ADMIN)).toEqual(['platform', 'academy', 'site', 'brand', 'connect', 'kukufiti']);
  });

  it('instructor sees no Access requests, Invites, Team or Audit', () => {
    expect(nav(INSTRUCTOR, 'academy')).toEqual(['overview', 'learners', 'courses', 'learning', 'submissions', 'capstones', 'content']);
    expect(nav(INSTRUCTOR, 'platform')).toEqual(['home', 'settings']);
    expect(ids(INSTRUCTOR)).toEqual(['platform', 'academy', 'brand']); // site needs site.leads:read; connect/kukufiti need platform.products:read
  });

  it('drops areas with no visible items; a caller with no permissions still gets platform and brand', () => {
    expect(ids([])).toEqual(['platform', 'brand']);
  });

  it('unavailable items stay in the list greyed, with a reason; available ones have none', () => {
    const connect = buildRegistry(new Set(ADMIN)).areas.find((a) => a.id === 'connect')!;
    expect(connect.stage).toBe('pre_launch');
    expect(connect.nav.find((n) => n.key === 'tenants')).toMatchObject({ available: false, unavailable_reason: 'after first tenant' });
    expect(connect.nav.find((n) => n.key === 'overview')).toMatchObject({ available: true, unavailable_reason: null });
  });

  it('shows Messages in the platform area and Leads (with a new_leads badge) in the Website area', () => {
    expect(nav(ADMIN, 'platform')).toContain('messages');
    expect(nav(INSTRUCTOR, 'platform')).not.toContain('messages');
    const site = buildRegistry(new Set(ADMIN)).areas.find((a) => a.id === 'site')!;
    expect(site.nav).toEqual([{ key: 'leads', label: 'Leads', href: '/site/leads', available: true, unavailable_reason: null, badge: 'new_leads' }]);
  });

  it('exposes badges for requests and submissions only (and new_leads under Website)', () => {
    const academy = buildRegistry(new Set(ADMIN)).areas.find((a) => a.id === 'academy')!;
    expect(academy.nav.filter((n) => n.badge).map((n) => [n.key, n.badge])).toEqual([
      ['requests', 'pending_requests'],
      ['submissions', 'submissions_awaiting'],
    ]);
  });

  it('matches the contract identifiers', () => {
    const areas = buildRegistry(new Set(ADMIN)).areas;
    expect(areas.map((a) => [a.id, a.name, a.mono, a.base_path])).toEqual([
      ['platform', 'Frixel Labs', 'F', '/'],
      ['academy', 'Academy', 'A', '/academy'],
      ['site', 'Website', 'W', '/site'],
      ['brand', 'Brand', 'B', '/brand'],
      ['connect', 'Frixel Connect', 'C', '/connect'],
      ['kukufiti', 'KukuFiti', 'K', '/kukufiti'],
    ]);
  });

  it('never leaks internal fields (permission) into the response', () => {
    expect(JSON.stringify(buildRegistry(new Set(ADMIN)))).not.toMatch(/permission/);
  });

  it('registry config sanity: unique product ids, unavailable items carry a reason', () => {
    expect(new Set(PRODUCTS.map((p) => p.id)).size).toBe(PRODUCTS.length);
    for (const a of [PLATFORM_AREA, ...PRODUCTS.flatMap((p) => (p.area ? [p.area] : []))]) {
      for (const n of a.nav) expect(n.available || !!n.unavailableReason).toBe(true);
    }
  });
});
