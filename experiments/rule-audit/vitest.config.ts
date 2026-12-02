import { defineConfig } from 'vitest/config';

// Run with: pnpm vitest run --config experiments/rule-audit/vitest.config.ts
// (needs the files from fetch.py; it is not part of the normal test run)
export default defineConfig({
  test: { include: ['experiments/rule-audit/audit.test.ts'], testTimeout: 600_000 },
});
