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

---
