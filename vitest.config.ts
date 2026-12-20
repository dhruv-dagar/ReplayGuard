import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['packages/*/src/**/*.test.ts', 'packages/*/tests/**/*.test.ts', 'apps/*/src/**/*.test.ts', 'apps/*/tests/**/*.test.ts'],
    exclude: ['**/node_modules/**', '**/dist/**', 'apps/dashboard/**'],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Integration tests share one Postgres database, so test files run one at a time.
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text-summary', 'lcov'],
      reportsDirectory: 'coverage',
      include: ['packages/*/src/**/*.ts', 'apps/*/src/**/*.ts'],
      // server.ts / worker.ts are process entry points (bootstrap only).
      exclude: ['**/*.test.ts', '**/index.ts', '**/types.ts', 'apps/*/src/server.ts', 'apps/*/src/worker.ts', 'packages/*/src/cli.ts', 'apps/dashboard/**'],
    },
  },
});
