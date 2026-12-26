# OpenPAPG Platform

A generic, from-scratch **Payment Aggregator / Payment Gateway (PAPG)** product build — a
complete, self-contained research guide *and* the actual codebase that follows it, in one repo.

## Start Here

**The complete, zero-to-builder PAPG guide** — 30 parts covering money movement fundamentals, the
Indian payment ecosystem (RBI, NPCI, UPI, IMPS, NEFT, RTGS, PSP Banks, TPAPs, TSPs), PAPG
architecture, the full payment lifecycle and state machine, every product module, a complete
technology stack blueprint, DevOps, QA/SDET strategy, security, reliability & observability,
performance engineering, database/ledger design, settlement, reconciliation, ISO 20022 & ISO 8583,
card networks and 3D Secure, recurring payments (NACH/UPI AutoPay), API and frontend design, a
12-phase development roadmap, team structure, a sample architecture, 20 real-world failure
scenarios, a full test case library, glossary, a project-building track, and a regulatory
traceability matrix — written so a non-technical beginner and a junior developer can both follow
it end to end. Indian context and ₹ throughout, animated diagrams for the key flows, light/dark
mode.

Two ways to read it:

- **As a browsable site, with per-page navigation** (Previous/Next links, sidebar, search, dark
  mode): open [`docs/index.html`](docs/index.html) via a local static server —
  ```bash
  cd docs && python3 -m http.server 4750
  # then open http://localhost:4750 in a browser
  ```
- **As one single file** (good for full-text search, grepping, or offline reading):
  [`docs/GUIDE.md`](docs/GUIDE.md) — identical content, no navigation needed.

Everything in this repo — the schema, the API design, the roadmap phase we're on — follows that
guide directly. Read **Part 20 (Development Roadmap)** and **Part 29 (Project-Building Track)**
first if you want the shortest path to understanding what's being built and why.

## Status

✅ **All 12 roadmap phases complete.** Structured logging with correlation IDs, liveness/readiness
split, graceful shutdown, and a production Dockerfile close out Phase 12. See
[Production Readiness](#production-readiness--what-this-actually-is) for an honest summary of
what that does and doesn't mean.

| Phase | Status |
|---|---|
| 1. Foundation | ✅ Done |
| 2. Merchant Management | ✅ Done |
| 3. Payment APIs | ✅ Done |
| 4. Payment Processing | ✅ Done |
| 5. Ledger | ✅ Done |
| 6. Refunds | ✅ Done |
| 7. Settlement | ✅ Done |
| 8. Reconciliation | ✅ Done |
| 9. Reporting | ✅ Done |
| 10. Risk & Security | ✅ Done |
| 11. Performance | ✅ Done |
| 12. Production Infrastructure | ✅ Done |

## Tech Stack

Chosen to match the TypeScript/Playwright skillset already used across this account's other
repos, per the research guide's Part 9 technology blueprint:

| Layer | Choice | Why |
|---|---|---|
| Language | TypeScript | Type safety matters more in financial code than almost anywhere else |
| Runtime | Node.js 20+ | — |
| Web framework | Express | Simple, universally documented, easy to read |
| Validation | Zod | Runtime validation + inferred TS types together |
| Database | PostgreSQL | Strong ACID guarantees needed for a ledger (guide Part 21) |
| ORM | Prisma | Schema-as-code, migrations, strong TS integration |
| Local dev DB/cache | Docker Compose (Postgres + Redis) | One-command local environment |
| Testing | Vitest + Supertest | Fast, TS-native, simple API testing |
| CI | GitHub Actions | Lint → typecheck → migrate → test → build, plus a job that builds the images, starts the whole compose stack and smoke-tests it |

Redis is used for idempotency keys (Phase 3), risk-engine velocity counters (Phase 10), and rate
limiting (Phase 10) — see guide Part 5.4/9.5.

## Running Locally

### The whole stack, one command (Docker)

```bash
docker compose up --build --wait     # or: npm run stack:up
```

This starts five services: `postgres`, `redis`, `migrate` (one-shot `prisma migrate deploy`),
`seed` (one-shot demo data) and `app` on http://localhost:3000. `--wait` returns once the app
answers `GET /ready` (database and Redis both reachable). Then:

```bash
node scripts/compose-smoke.mjs       # or: npm run stack:smoke - 8 HTTP checks against the running stack
docker compose down -v               # or: npm run stack:down - stop and delete the demo data
```

Demo logins from `prisma/seed.ts` (local/CI only, change them anywhere shared):

| Role | Email | Password |
|---|---|---|
| `OPS_ADMIN` | `ops-admin@example.com` | `ChangeMe123!` |
| `SUPPORT_AGENT` | `support@example.com` | `ChangeMe123!` |
| `MERCHANT_ADMIN` of the ACTIVE merchant "Demo Store" | `demo-merchant@example.com` | `DemoMerchant123!` |

All values in `docker-compose.yml` are demo values. The demo stack allows 200 logins per 15
minutes per IP (`LOGIN_RATE_LIMIT_MAX`) so repeated test runs from one machine do not lock
themselves out; the code default is 10.

The end-to-end API test suite for this service lives in a separate repo,
[playwright-starter-framework](https://github.com/ghanendra-sdet/playwright-starter-framework),
which checks this repo out, starts it with the command above and runs Playwright API tests
against it.

### Developing against your own code

```bash
cp .env.example .env       # then set a real JWT_SECRET (see the comment in .env.example)
npm install
npm run docker:up          # starts only Postgres + Redis
npm run prisma:migrate     # creates the database schema
npm run prisma:seed        # demo logins (see the table above)
npm run dev                # starts the API on http://localhost:3000
```

Verify it's alive and ready:

```bash
curl http://localhost:3000/health
# {"status":"ok"}                                          - liveness: is the process up at all?

curl http://localhost:3000/ready
# {"status":"ready","dependencies":{"database":"connected","redis":"connected"}}
#                                                            - readiness: can it actually serve traffic?
```

Other useful commands:

```bash
npm run lint
npm run typecheck
npm test                # unit tests - no database required
npm run test:integration  # API/RBAC tests - requires docker:up + prisma:migrate first
npm run test:all
npm run build
npm run docker:down
```

## API Endpoints

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /health` | None | Liveness only — no dependency checks (Phase 12) |
| `GET /ready` | None | Readiness — checks Postgres and Redis (Phase 12) |
| `POST /merchants` | None (self-service) | Onboard a new merchant + its first `MERCHANT_ADMIN` user |
| `GET /merchants/:id` | Bearer token (JWT) | View a merchant — own merchant only, or any if internal staff |
| `POST /merchants/:id/documents` | Bearer token (JWT) | Upload a KYC document reference (`PAN` / `GST` / `BANK_PROOF`) |
| `PATCH /merchants/:id/documents/:documentId/status` | `OPS_ADMIN` only | Verify or reject a document |
| `PATCH /merchants/:id/status` | `OPS_ADMIN` only | Activate / suspend / reject a merchant — blocked until required documents are verified |
| `POST /merchants/:id/api-keys` | Bearer token (JWT) | Generate a new API key for calling the Payment APIs (plaintext shown once) |
| `GET /merchants/:id/api-keys` | Bearer token (JWT) | List API keys (prefix only, never the plaintext again) |
| `DELETE /merchants/:id/api-keys/:keyId` | Bearer token (JWT) | Revoke an API key |
| `POST /auth/login` | None | Exchange email + password for a JWT |
| `POST /payments` | API key (`Authorization: Bearer opapg_live_...`) + `Idempotency-Key` header | Initiate a payment — blocked unless the merchant is `ACTIVE`; resolves synchronously via a simulated bank adapter to `SUCCESS` / `FAILED` / `PENDING` (see magic-VPA table below) |
| `GET /payments/:id` | API key | Full payment record — 403 if it belongs to a different merchant |
| `GET /payments/:id/status` | API key | Just `{ id, status }` |
| `POST /payments/:id/refund` | API key + `Idempotency-Key` header | Full or partial refund (omit `amountPaise` for full) — rejects over-refunding and refunding a non-`SUCCESS`/`PARTIALLY_REFUNDED` payment |
| `GET /payments/:id/refunds` | API key | List all refunds for a payment |
| `POST /merchants/:id/settlements` | `OPS_ADMIN` only | Run a settlement batch for `[periodStart, periodEnd)` — clears eligible payments, calculates the MDR fee, writes the payout ledger entries |
| `GET /merchants/:id/settlements` | Bearer token (JWT) | List settlement batches |
| `POST /merchants/:id/reconciliation` | `OPS_ADMIN` / `SUPPORT_AGENT` | Run reconciliation for a period against a supplied (simulated) bank statement |
| `GET /merchants/:id/reconciliation` | `OPS_ADMIN` / `SUPPORT_AGENT` | List reconciliation runs |
| `GET /merchants/:id/reconciliation/:runId/mismatches` | `OPS_ADMIN` / `SUPPORT_AGENT` | List mismatches found in a run |
| `POST /merchants/:id/reconciliation/mismatches/:mismatchId/resolve` | `OPS_ADMIN` only | Mark a mismatch resolved |
| `GET /merchants/:id/reports/transactions?from=&to=&status=&format=` | Bearer token (JWT) | Filtered transaction list — `format=csv` for a CSV download instead of JSON |
| `GET /merchants/:id/reports/summary?from=&to=` | Bearer token (JWT) | Counts by status, success rate, gross successful volume for a period |
| `PUT /merchants/:id/webhook` | Bearer token (JWT) | Set the webhook delivery URL (returns a signing secret) |
| `GET /merchants/:id/webhook` | Bearer token (JWT) | View current webhook config |
| `GET /merchants/:id/webhook-deliveries` | Bearer token (JWT) | Delivery history, successful and failed |
| `POST /merchants/:id/webhook-deliveries/:deliveryId/redeliver` | Bearer token (JWT) | Manually retry a failed delivery |

### Simulated UPI bank responses (magic VPAs)

There is no real bank integration — `POST /payments` with `method: "upi"` resolves via the local
part of the `vpa` (the text before `@`):

| VPA local part contains... | Outcome |
|---|---|
| `fail` | `FAILED` |
| `pending` or `timeout` | `PENDING` |
| anything else | `SUCCESS` |

e.g. `rahul.fail@oksbi` → `FAILED`, `priya.pending@okhdfc` → `PENDING`, `rahul@oksbi` → `SUCCESS`.

### Simulated risk decisions (magic VPAs) — checked before the above

The risk engine (Phase 10) runs *before* the bank adapter — a `BLOCK` never reaches it at all:

| VPA local part contains... | Risk decision | Payment result |
|---|---|---|
| `risky` | `BLOCK` | `FAILED`, no bank call, no ledger entry |
| `challenge` | `CHALLENGE` | Proceeds normally (no step-up-auth UI exists in this simulation) — recorded on the `RiskAssessment` row |
| anything else | `APPROVE` (unless real velocity/amount rules trigger) | Proceeds to the adapter as normal |

Real (non-magic) scoring: 5+ payment attempts from the same VPA in 10 minutes, or an amount over
the illustrative ₹1,00,000 threshold, add to a 0–100 score — ≥70 blocks, ≥30 challenges.

### Rate limits

| Endpoint | Limit |
|---|---|
| `POST /auth/login` | 10 attempts / 15 minutes, per client IP |
| `POST /payments` | 100 requests / minute, per merchant |

## Performance Testing

Four [k6](https://k6.io) scripts in `tests/performance/`, matching the guide's Part 14 test
types. Each is self-contained — `setup()` onboards, KYC-verifies, and activates its own throwaway
test merchant against the running API, so there's no manual prep beyond having the app (and
`npm run prisma:seed`) already running.

```bash
# Install k6 (macOS): brew install k6  -- see k6.io/docs/get-started/installation for other OSes
npm run docker:up && npm run prisma:migrate && npm run prisma:seed
npm run dev   # in one terminal

# in another terminal:
npm run perf:load     # steady 20 VUs for 2m - "does this work under expected normal traffic?"
npm run perf:stress   # ramps 0 -> 200 VUs - "where does it start to break?"
npm run perf:spike    # 5 -> 150 VUs in 10s, back down - "does it recover cleanly after a flash-sale-style spike?"
npm run perf:soak     # 15 VUs for 10m by default (override: --env SOAK_DURATION=4h) - "does it degrade over time?"
```

k6 prints P50/P90/P95/P99 latency and error rate at the end of every run — the guide's Part 14
framing applies directly: watch **P99, not the average**, since that's the number your worst real
customer actually experiences. Each script also declares `thresholds` (e.g. `p(95)<500` for
`load-test.js`) that make k6 exit non-zero on failure, so these are CI-ready as-is, not just
manual/interactive tools.

**Honest limitation:** these scripts are written and syntax-checked (`node --check`) but not
executed in this repo's own development sandbox — no Docker there means no live Postgres/Redis to
run the actual app against, and no k6 binary either. Verify them yourself before trusting the
numbers they'd report.

## Database Schema

`prisma/schema.prisma` mirrors the generic schema from the research guide's Part 21 and Part 7:
`merchants`, `users` (with role-based `UserRole`), `merchant_documents`, `merchant_bank_accounts`,
`audit_logs`, plus the Phase 1 payment-shaped tables (`payments`, `payment_events`,
`ledger_entries`, `refunds`, `settlements`). Amounts are stored as `BigInt` paise everywhere —
never a float or decimal type — per the guide's Part 1.6 rule.

## Observability & Operations (Phase 12)

- **Structured logging** (`src/lib/logger.ts`): one JSON object per line to stdout — the shape a
  real log aggregator (ELK/OpenSearch, or a cloud-native equivalent — guide Part 13.2) expects,
  not free text.
- **Correlation IDs** (`src/middleware/correlationId.ts`): every request gets an `X-Correlation-Id`
  (honors one supplied by an upstream caller, otherwise generates one), echoed back on the
  response and attached to every log line for that request — guide Part 13.2: "pull every log
  line related to one specific customer request across the entire system, instantly."
- **Liveness vs. readiness** (`/health` vs `/ready`): `/health` never checks dependencies — a
  liveness probe failing because Postgres hiccuped would restart a perfectly healthy process for
  no benefit. `/ready` checks Postgres *and* Redis and is what an orchestrator should gate traffic
  routing on.
- **Graceful shutdown** (`src/index.ts`): on `SIGTERM`/`SIGINT`, stops accepting new connections,
  lets in-flight requests finish, *then* closes the DB/Redis connections, with a 10s hard timeout
  so a stuck connection can't block shutdown forever.
- **Production Dockerfile**: multi-stage (build → slim runtime), non-root user, a `HEALTHCHECK`
  wired to `/health`. The runtime stage copies the Prisma client generated in the build stage
  (the Prisma CLI is a dev dependency and is not in the runtime image). `docker-compose.yml` runs
  the whole stack for local use and CI (the `build` stage doubles as the image for the one-shot
  `migrate` and `seed` services); this `Dockerfile` is what Part 10's DevOps pipeline
  (build → registry → deploy) would actually ship.

## Development Roadmap

Following the research guide's Part 20 (12 phases): Foundation → Merchant Management → Payment
APIs → Payment Processing → Ledger → Refunds → Settlement → Reconciliation → Reporting →
Risk/Security → Performance → Production Infrastructure. **All 12 phases complete.**

## Production Readiness — what this actually is

Every phase in this repo was built and, wherever a live Postgres/Redis/Docker was actually
available, verified — but **"12/12 roadmap phases done" is not the same claim as "production
ready,"** and this project deliberately does not blur that line. Concretely, still missing before
this could touch real money (see the guide's own Part 29 for the fuller version of this argument):

- **No real bank/network integration, anywhere.** Every "bank response" in this codebase is a
  deterministic simulation (`adapters/upi.adapter.ts`, magic VPAs) - there is no NPCI, card
  network, or actual settlement-file exchange with any real institution.
- **No RBI Payment Aggregator authorization**, no real nodal bank account, no real KYC/AML
  verification pipeline (documents are metadata references, never actually inspected).
- **No multi-region/multi-AZ deployment, no real DR drill, no defined RPO/RTO** (guide Part 13.1) -
  this runs as a single instance against a single Postgres/Redis.
- **No real webhook retry queue** - Phase 4 explicitly scoped this to one delivery attempt plus a
  manual redelivery endpoint, not an automated backoff queue.
- **No PCI DSS scope reduction work, no real tokenization vault** - card details are never
  actually collected in this simulation, so this is untested, not proven safe.
- **Performance numbers are unverified** - the k6 scripts (Phase 11) are written but not run
  against a real deployment; there is no evidence yet for any specific TPS this can sustain.

What Phase 12 *did* add is the operational scaffolding real production readiness would be built
on top of — structured logs, correlation IDs, correct liveness/readiness semantics, graceful
shutdown, a real deployable image. That's a meaningfully different (and smaller) claim than "this
is production ready," and this repo makes the smaller claim on purpose.

## Scope (non-negotiable from day one)

- **Generic and independent.** No proprietary company names, internal services, or confidential
  business logic — same rule the research guide follows.
- **Educational/portfolio project, not a production financial system.** It will not hold or move
  real customer funds. This distinction should stay explicit everywhere it matters (README,
  onboarding docs, code comments where relevant) as the project grows.
