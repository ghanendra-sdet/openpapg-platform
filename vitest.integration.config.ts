import { defineConfig } from 'vitest/config';

// Integration tests share ONE real Postgres/Redis with no per-test
// isolation (no transactional rollback, no per-file schema) - each
// file's beforeEach calls resetDatabase(), which wipes and recreates
// merchant/payment state. Vitest parallelizes across test FILES by
// default, which - found the hard way, running this against a real
// database for the first time - causes one file's resetDatabase() to
// delete rows a concurrently-running file is mid-transaction with,
// producing exactly the FK-violation and "404 where 201 expected" chaos
// a shared, uncoordinated database under concurrent test files would
// predict. fileParallelism: false forces test files to run one at a
// time, trading some wall-clock speed for correctness - the right
// tradeoff for a suite that's about verifying real financial invariants,
// not about being fast.
export default defineConfig({
  test: {
    setupFiles: ['./tests/setup.ts'],
    fileParallelism: false,
  },
});
