/**
 * The product registry (Admin v1 slice 4): a typed config file, not a database table. It lists what
 * Frixel actually runs today and nothing aspirational (AGENTS.md section 1: do not confuse roadmaps with
 * capabilities). Add a product here only when it exists. `stage` is a statement by the maintainer.
 */
export type ProductStage = 'live' | 'pilot' | 'internal';

export interface ProductDefinition {
  id: string;
  name: string;
  stage: ProductStage;
  summary: string;
  /** Which configured health URL to ping, or null when the product has no health endpoint. */
  health: 'academy' | 'site' | null;
  /** Where people reach it. Interim Vercel URLs until frixellabs.com exists (Fred, 2026-11-08). */
  publicUrl: string | null;
}

export const PRODUCTS: readonly ProductDefinition[] = [
  { id: 'academy', name: 'Frixel Academy', stage: 'pilot', summary: 'Invite-only developer academy: learner app and API (apps/web, apps/api).', health: 'academy', publicUrl: 'https://frixellabs.vercel.app/academy' },
  { id: 'site', name: 'Company website', stage: 'live', summary: 'Company marketing site (apps/web).', health: 'site', publicUrl: 'https://frixellabs.vercel.app' },
  { id: 'admin', name: 'Admin console', stage: 'internal', summary: 'This console (apps/admin). Its backend is the API checked under Frixel Academy.', health: null, publicUrl: null },
];
