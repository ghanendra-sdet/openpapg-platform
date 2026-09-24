# OpenPAPG Platform

A generic, from-scratch **Payment Aggregator / Payment Gateway (PAPG)** product build — a
complete, self-contained research guide *and* the actual codebase that follows it, in one repo.

## Start Here

**The complete, zero-to-builder PAPG guide** — 29 parts covering money movement fundamentals, the
Indian payment ecosystem (RBI, NPCI, UPI, IMPS, NEFT, RTGS, PSP Banks, TPAPs, TSPs), PAPG
architecture, the full payment lifecycle and state machine, every product module, a complete
technology stack blueprint, DevOps, QA/SDET strategy, security, reliability & observability,
performance engineering, database/ledger design, settlement, reconciliation, ISO 20022, API and
frontend design, a 12-phase development roadmap, team structure, a sample architecture, 20
real-world failure scenarios, a full test case library, glossary, and a project-building track —
written so a non-technical beginner and a junior developer can both follow it end to end. Indian
context and ₹ throughout, animated diagrams for the key flows, light/dark mode.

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

🚧 **Phase 11: Performance** — k6 load/stress/spike/soak test scripts against the real API, each
self-contained (onboards and activates its own test merchant via `setup()`).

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
| 12. Production Infrastructure | 🔲 Not started |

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
| CI | GitHub Actions | Lint → typecheck → migrate → test → build, on every push/PR |

Redis is provisioned in `docker-compose.yml` but not yet wired into the app — it's needed for
idempotency keys and distributed locks (guide Part 5.4), which come with Phase 3/4 (Payment
APIs/Processing), not Phase 1.

## Running Locally

```bash
cp .env.example .env       # then set a real JWT_SECRET (see the comment in .env.example)
npm install
npm run docker:up          # starts Postgres + Redis
npm run prisma:migrate     # creates the database schema
npm run prisma:seed        # creates one OPS_ADMIN login for local testing
npm run dev                # starts the API on http://localhost:3000
```

Verify it's alive:

```bash
curl http://localhost:3000/health
# {"status":"ok","database":"connected"}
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

## Development Roadmap

Following the research guide's Part 20 (12 phases): Foundation → Merchant Management → Payment
APIs → Payment Processing → Ledger → Refunds → Settlement → Reconciliation → Reporting →
Risk/Security → Performance → Production Infrastructure. Currently at **Phase 2**.

## Scope (non-negotiable from day one)

- **Generic and independent.** No proprietary company names, internal services, or confidential
  business logic — same rule the research guide follows.
- **Educational/portfolio project, not a production financial system.** It will not hold or move
  real customer funds. This distinction should stay explicit everywhere it matters (README,
  onboarding docs, code comments where relevant) as the project grows.
