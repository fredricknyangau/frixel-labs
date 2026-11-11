import { describe, expect, it } from 'vitest';
import { PERMISSIONS } from '../identity/index.js';
import { PLATFORM_AREA, PRODUCTS } from '../platform/index.js';

/** Platform holds permissions as plain strings (it imports no other module); this keeps them honest. */
describe('registry nav permissions (ADR-0021)', () => {
  it('every nav item permission is a real permission or null (any staff)', () => {
    const known = new Set<string>(PERMISSIONS);
    for (const area of [PLATFORM_AREA, ...PRODUCTS.flatMap((p) => (p.area ? [p.area] : []))]) {
      for (const n of area.nav) {
        if (n.permission !== null) expect(known.has(n.permission), `${area.name} > ${n.key}: ${n.permission}`).toBe(true);
      }
    }
  });
});
