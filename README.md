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

🚧 **Phase 3: Payment APIs** — merchant API keys, `POST /payments` with Redis-backed idempotency
(guide Part 5.4), and payment lookup are in. The payment stops at `INITIATED` — actually talking
to a (simulated) bank is Phase 4.

| Phase | Status |
|---|---|
| 1. Foundation | ✅ Done |
| 2. Merchant Management | ✅ Done |
| 3. Payment APIs | ✅ Done |
| 4–12 | 🔲 Not started |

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
| `POST /payments` | API key (`Authorization: Bearer opapg_live_...`) + `Idempotency-Key` header | Initiate a payment — blocked unless the merchant is `ACTIVE`; stops at `INITIATED` (Phase 3 scope) |
| `GET /payments/:id` | API key | Full payment record — 403 if it belongs to a different merchant |
| `GET /payments/:id/status` | API key | Just `{ id, status }` |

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
