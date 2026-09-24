// Runs before any test file is imported (see vitest.config.ts's setupFiles).
// Provides safe test defaults for env vars that src/config/env.ts validates
// eagerly at import time, so `npm test` doesn't require a real .env file to
// exist - matching Phase 1's "tests work with or without a live database"
// principle, extended to also not require secrets to be pre-configured.
process.env.NODE_ENV ??= 'test';
process.env.JWT_SECRET ??= 'test-only-secret-do-not-use-in-production-xxxxxxxxxxxxxxxx';
process.env.DATABASE_URL ??= 'postgresql://openpapg:openpapg_dev_only@localhost:5432/openpapg?schema=public';
