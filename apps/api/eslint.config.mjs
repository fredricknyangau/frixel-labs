// @ts-check
import js from '@eslint/js';
import tseslint from 'typescript-eslint';

/**
 * Module-boundary rules (ADR-0011).
 *
 * A Nest "module" is only as isolated as the imports that cross its folder.
 * `no-restricted-imports` fails the lint run if Academy reaches into Identity's
 * internals (or vice versa). The ONLY allowed entry point into another module
 * is its `index.ts` barrel, which re-exports the module's public interface.
 *
 * Pattern semantics are gitignore-style; `!` re-includes a path. These
 * patterns are checked against the import specifier text, e.g.
 * '../../identity/services/session.service.js' is blocked,
 * '../../identity/index.js' is allowed.
 *
 * test/unit/module-boundaries.spec.ts proves the rule really fails.
 */
const boundaryPattern = (otherModule) => ({
  group: [`**/${otherModule}/**`, `!**/${otherModule}/index.js`],
  message: `Import only from the ${otherModule} module's public interface (its index.ts). Reaching into its internals breaks the module boundary (ADR-0011).`,
});

/**
 * The domain layer is plain TypeScript: no Nest decorators, no Prisma.
 * That is what makes it unit-testable without a container and portable.
 */
const domainPurityPattern = {
  group: ['@nestjs/*', '**/generated/**', '@prisma/*'],
  message: 'The domain layer must not depend on Nest or Prisma (ADR-0011).',
};

// NOTE: ESLint does not MERGE options of the same rule across config blocks,
// the later block replaces the earlier one. Overlapping file sets therefore
// need their patterns combined in a single block (see `domain` below).
export const boundaryRule = (otherModule) => ({
  'no-restricted-imports': ['error', { patterns: [boundaryPattern(otherModule)] }],
});
export const domainRule = (otherModule) => ({
  'no-restricted-imports': ['error', { patterns: [boundaryPattern(otherModule), domainPurityPattern] }],
});

// Several modules at once (the rule is replaced, not merged, per config block).
export const boundaryRules = (...others) => ({
  'no-restricted-imports': ['error', { patterns: others.map(boundaryPattern) }],
});
export const domainRules = (...others) => ({
  'no-restricted-imports': ['error', { patterns: [...others.map(boundaryPattern), domainPurityPattern] }],
});

export default tseslint.config(
  { ignores: ['dist/**', 'src/generated/**', 'coverage/**', 'node_modules/**'] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_', varsIgnorePattern: '^_' }],
      // Nest DI relies on classes used only as types in constructors.
      '@typescript-eslint/consistent-type-imports': 'off',
      'no-restricted-syntax': [
        'error',
        {
          selector: "MemberExpression[property.name=/^\\$(query|execute)RawUnsafe$/]",
          message: 'Never use the *Unsafe raw SQL APIs. Use the tagged-template $queryRaw / $executeRaw (ADR-0012).',
        },
      ],
    },
  },
  // Academy and Identity use Platform (audit) only through platform/index.ts (ADR-0020).
  { files: ['src/modules/academy/**/*.ts'], rules: boundaryRules('identity', 'platform', 'site') },
  { files: ['src/modules/identity/**/*.ts'], rules: boundaryRules('academy', 'site') },
  { files: ['src/modules/academy/domain/**/*.ts'], rules: domainRules('identity', 'platform', 'site') },
  { files: ['src/modules/identity/domain/**/*.ts'], rules: domainRules('academy', 'site') },
  // Site uses Platform only through platform/index.ts (ADR-0023) and no other domain module.
  { files: ['src/modules/site/**/*.ts'], rules: boundaryRules('identity', 'academy', 'platform') },
  // Platform depends on NO other domain module at all, not even through their index files.
  {
    files: ['src/modules/platform/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['**/identity/**', '**/academy/**', '**/admin/**', '**/site/**'],
              message: 'Platform must not import any other domain module (ADR-0020).',
            },
          ],
        },
      ],
    },
  },
  // Admin is controllers only: it may use other modules through their index.ts, nothing deeper.
  { files: ['src/modules/admin/**/*.ts'], rules: boundaryRules('identity', 'academy', 'platform', 'site') },
);
