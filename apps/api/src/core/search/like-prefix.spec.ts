import { describe, expect, it } from 'vitest';
import { likePrefix } from './like-prefix.js';

describe('likePrefix', () => {
  it('lower-cases, trims and appends the prefix wildcard', () => {
    expect(likePrefix('  AmIn ')).toBe('amin%');
  });
  it('escapes LIKE wildcards and the escape character so input is always literal', () => {
    expect(likePrefix('50%_off\\')).toBe('50\\%\\_off\\\\%');
  });
  it('returns null for empty or whitespace-only input (no filter)', () => {
    expect(likePrefix(undefined)).toBeNull();
    expect(likePrefix('   ')).toBeNull();
  });
});
