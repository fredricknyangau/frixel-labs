import { describe, expect, it } from 'vitest';
import { searchPrefix } from './onboarding.service.js';

describe('searchPrefix', () => {
  it('lower-cases, trims and appends the prefix wildcard', () => {
    expect(searchPrefix('  AmIn ')).toBe('amin%');
  });
  it('escapes LIKE wildcards and the escape character so input is always literal', () => {
    expect(searchPrefix('50%_off\\')).toBe('50\\%\\_off\\\\%');
  });
  it('returns null for empty or whitespace-only input (no filter)', () => {
    expect(searchPrefix(undefined)).toBeNull();
    expect(searchPrefix('   ')).toBeNull();
  });
});
