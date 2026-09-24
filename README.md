# OpenPAPG Platform

A generic, from-scratch **Payment Aggregator / Payment Gateway (PAPG)** product build — a
complete, self-contained research guide *and* the actual codebase that follows it, in one repo.

## Start Here

**[`docs/GUIDE.md`](docs/GUIDE.md)** — the complete, single-file, zero-to-builder PAPG guide.
Money movement fundamentals, the Indian payment ecosystem, PAPG architecture, the full payment
lifecycle and state machine, every product module, a complete technology stack blueprint, DevOps,
QA/SDET strategy, security, reliability, performance engineering, database/ledger design,
settlement, reconciliation, ISO 20022, API and frontend design, a 12-phase development roadmap,
team structure, a sample architecture, 20 real-world failure scenarios, a full test case library,
glossary, and a project-building track — written so a non-technical beginner and a junior
developer can both follow it end to end, in order, without needing any other document.

Everything in this repo — the schema, the API design, the roadmap phase we're on — follows that
guide directly. Read **Part 20 (Development Roadmap)** and **Part 29 (Project-Building Track)**
first if you want the shortest path to understanding what's being built and why.

## Status

🚧 **Phase 1: Foundation** — repo scaffolded, base ledger-shaped schema in place, CI skeleton
wired up. No payment processing logic yet (that's Phase 3–4).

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
cp .env.example .env
npm install
npm run docker:up          # starts Postgres + Redis
npm run prisma:migrate     # creates the database schema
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
npm test
npm run build
npm run docker:down
```

## Database Schema (Phase 1)

`prisma/schema.prisma` mirrors the generic schema from the research guide's Part 21:
`merchants`, `payments`, `payment_events` (append-only state-transition audit trail),
`ledger_entries` (append-only double-entry ledger), `refunds`, `settlements`. Amounts are stored
as `BigInt` paise everywhere — never a float or decimal type — per the guide's Part 1.6 rule.

## Development Roadmap

Following the research guide's Part 20 (12 phases): Foundation → Merchant Management → Payment
APIs → Payment Processing → Ledger → Refunds → Settlement → Reconciliation → Reporting →
Risk/Security → Performance → Production Infrastructure. Currently at **Phase 1**.

## Scope (non-negotiable from day one)

- **Generic and independent.** No proprietary company names, internal services, or confidential
  business logic — same rule the research guide follows.
- **Educational/portfolio project, not a production financial system.** It will not hold or move
  real customer funds. This distinction should stay explicit everywhere it matters (README,
  onboarding docs, code comments where relevant) as the project grows.
