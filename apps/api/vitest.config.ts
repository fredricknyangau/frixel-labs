import { defineConfig } from 'vitest/config';

// Unit tests: pure domain logic and anything that needs no database.
export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['src/**/*.spec.ts', 'test/unit/**/*.spec.ts'],
  },
});
