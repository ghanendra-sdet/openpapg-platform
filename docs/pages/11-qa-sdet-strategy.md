# PART 11 — QA / SDET Master Strategy

## 11.1 The Full Testing Pyramid for a PAPG

```mermaid
flowchart TD
    U["Unit Tests<br/>most numerous, fastest, cheapest"]
    A["API / Integration Tests"]
    C["Contract Tests"]
    E["End-to-End Tests"]
    P["Performance / Security / Resilience<br/>fewest, slowest, most expensive"]
    U --> A --> C --> E --> P
```

<div class="diagram-legend">Volume and speed run in opposite directions: unit tests are cheap enough to run thousands of times a day; the top layer (chaos/load/security testing) is expensive enough to run far less often. A PAPG-specific layer sits *around* this whole pyramid, not inside any one level of it — idempotency, webhook, reconciliation, settlement, and refund/reversal/chargeback testing (Part 25) all cut across every layer above rather than belonging to just one.</div>

| Layer | What It Covers | Example |
|---|---|---|
| **Unit Testing** | Individual functions/classes in isolation | Fee calculation logic given a specific merchant rate |
| **API Testing** | Each API endpoint's contract, in isolation from the UI | `POST /payments` with valid/invalid payloads |
| **Integration Testing** | Multiple internal components working together, often with mocked external dependencies | Payment service + Ledger service + a mocked bank adapter |
| **Contract Testing** | Verifying a service's API actually matches what its consumers expect, catching breaking changes early | Merchant-facing API matches its published OpenAPI spec |
| **UI Testing** | The actual checkout/dashboard experience | Completing a checkout flow in a real browser |
| **End-to-End (E2E) Testing** | The full real chain, ideally against real (sandboxed) bank/network test environments | A full UPI payment from checkout click to webhook receipt |
| **Database Testing** | Verifying data actually lands correctly, including edge cases like precision and constraints | Confirming amounts are stored as exact integers, never floats |
| **Webhook Testing** | Delivery, retries, signature verification, deduplication | Simulating a merchant endpoint returning `500` and confirming retry behavior |
| **Negative Testing** | Deliberately invalid inputs and states | Negative amounts, missing fields, illegal state transitions |
| **Security Testing** | Vulnerability classes specific to this domain (Part 12) | Attempting SQL injection on a search field, replaying an old webhook signature |
| **Performance Testing** | Load, stress, spike, soak (Part 14) | Sustained 1,000 TPS for an hour |
| **Reliability Testing** | Chaos scenarios (Part 8, Part 16) | Killing a dependency mid-transaction |
| **Reconciliation Testing** | Verifying the reconciliation engine actually catches mismatches | Injecting a deliberately mismatched settlement file |
| **Settlement Testing** | Verifying payout math and timing | Confirming net settlement equals gross minus fees, exactly |
| **Ledger Testing** | Verifying the ledger always balances | Confirming sum(debits) == sum(credits) after any test scenario |
| **Mobile Testing** | Checkout experience on real/representative mobile devices | Small screens, slower networks, app-to-app UPI redirects |
| **Cross-Browser Testing** | Checkout consistency across browsers | Safari, Chrome, Firefox, Edge |

## 11.2 Automation Framework Design

**Recommended generic project structure (illustrative — adapt to your chosen stack):**

```text
papg-automation/
├── api-tests/
│   ├── payments/
│   ├── refunds/
│   ├── webhooks/
│   └── merchants/
├── ui-tests/
│   ├── checkout/
│   └── dashboard/
├── fixtures/            # Reusable test data setup/teardown
├── page-objects/        # UI test abstractions (Page Object Model)
├── api-clients/         # Reusable, typed API request wrappers
├── test-data/           # Static and generated test data
├── utils/                # Shared helpers (auth, assertions, retries)
├── config/                # Environment-specific configuration
└── reports/                # Generated test output
```

| Tool | Typical Role |
|---|---|
| **Playwright / Selenium** | Browser/UI automation |
| **REST Assured / Postman (or Playwright's own API testing)** | API automation |
| **Page Object Model** | A design pattern isolating UI structure from test logic, so a UI change only requires updating one place |
| **Allure** | Rich, shareable test reporting |
| **CI/CD Integration** | Running the automation suite automatically on every pull request and before every deployment |
| **Test Environment Management** | Keeping test data and environment state clean and repeatable between runs — a common source of flaky tests when neglected |

**Idempotency and retry testing specifically:** every payment-related test suite should include explicit tests that (a) send the same idempotency key twice and confirm one result, (b) simulate a timeout and confirm the correct `PENDING` handling, and (c) simulate duplicate webhook delivery and confirm no double-processing — these are the tests most teams forget, and exactly the ones that catch the bugs described in Part 8.

## 11.3 The Pyramid, by Actual Count [ILLUSTRATIVE]

Section 11.1's pyramid shows *shape* — more at the bottom, fewer at the top. Here's what that shape actually looks like as real test counts for a mid-size PAPG codebase, so "most numerous" and "fewest" have concrete numbers behind them:

| Layer | Illustrative Test Count | Typical Run Time (full suite) | Runs |
|---|---|---|---|
| Unit | ~2,000 | under 2 minutes | Every commit, every PR |
| API / Integration | ~450 | 5–10 minutes | Every PR, pre-merge |
| Contract | ~60 | 2–3 minutes | Every PR, pre-merge |
| End-to-End | ~40 | 20–30 minutes | Pre-deploy, not every PR |
| Performance / Security / Resilience | ~15 defined scenarios | Hours | Scheduled (nightly/weekly), not per-PR |

**Why the run-time column matters as much as the count column:** a suite structured this way lets a developer get unit-level feedback in under two minutes on every single commit, while the genuinely expensive layers (E2E, performance) run on a schedule that doesn't block every PR. A team that inverts this — a thin unit layer and a bloated E2E layer doing the unit layer's job — ends up with 20-minute feedback loops on every commit, which quietly pushes engineers toward testing less, not more, simply because the feedback is too slow to want to wait for.

## 11.4 Flaky Tests: The Failure Mode the Pyramid Itself Doesn't Warn You About

Every test category above assumes a passing test *means* something and a failing test *means* something. A **flaky test** — one that passes or fails non-deterministically against the exact same code — breaks that assumption quietly, and a PAPG's own async, network-heavy nature (webhooks, bank callbacks, timeouts) makes this domain more flaky-prone than most.

**Why flaky tests are a worse problem than a test that simply fails every time:** a consistently failing test gets fixed or explicitly skipped — it's visible. A flaky test trains the team to click "re-run" without investigating, and once that habit forms, a *genuine* new regression that happens to land on a flaky test gets the same reflexive re-run treatment instead of the scrutiny it needs. The suite technically still "passes eventually," while its actual signal value has quietly gone to zero.

**Where flakiness specifically comes from in a PAPG test suite, concretely:**

| Source | Why It's Flaky, Not Just Slow |
|---|---|
| Polling for an async webhook delivery with a fixed, short timeout | Passes when the test environment is fast that run, fails when it's momentarily under load — the test's correctness depends on infrastructure timing, not on the code under test |
| Shared test data across parallel test workers (e.g., two tests reusing the same merchant ID) | One worker's refund test mutates state a different worker's balance-check test reads mid-run — the failure depends on scheduling, not on either test's own logic |
| Idempotency-key collisions across parallel runs (Part 5.5) | A key generated from a timestamp with insufficient resolution can collide under fast parallel execution — the exact mechanism meant to prevent duplicate *payments* accidentally creates duplicate *test* conflicts |
| Mocked time that doesn't fully replace the real clock everywhere the code under test reads it | A test that mocks `Date.now()` in one layer but hits a database `NOW()` default in another sees two disagreeing clocks — intermittent, and only under specific timing |

**What actually fixes this, as team practice, not just a testing tip:**
1. **Quarantine, don't silently ignore.** A flaky test gets tagged and tracked separately, with visible ownership — never just deleted or left to fail invisibly in a report nobody reads.
2. **Track a flakiness rate as an explicit metric**, the same way Part 13.2 tracks payment success rate — a rising flakiness rate is an early warning the suite's reliability is degrading, exactly like a rising error rate warns about the product itself.
3. **Treat "add a longer timeout" or "add a retry" as triage, not a fix.** It can buy time, but the root cause (usually one of the four rows above) still needs to be found — a suite held together entirely by generous timeouts and blind retries is one infrastructure hiccup away from mass, uninformative failures right before a release.

---
