# PART 6 — Product Requirements: Turning Business Needs Into a Buildable Spec

## 6.1 The Standard Documents

| Document | Full Name | Purpose |
|---|---|---|
| **BRD** | Business Requirements Document | What the *business* needs and why, in business language |
| **PRD** | Product Requirements Document | What the *product* should do, from a user's point of view |
| **FRD** | Functional Requirements Document | Precise, testable functional behavior |
| **API Specification** | — | The exact technical contract developers build against (often OpenAPI/Swagger format) |
| **Acceptance Criteria** | — | The specific, checkable conditions that define "this feature is done" |
| **User Stories** | — | "As a [role], I want [goal], so that [benefit]" — a lightweight requirement format |
| **NFRs** | Non-Functional Requirements | How well the system must perform — speed, uptime, security — not just what it does |
| **SLA / SLO** | Service Level Agreement / Objective | A committed (SLA) or targeted (SLO) measurable promise, e.g. "99.9% of API calls respond within 500ms" |

## 6.2 Example Requirements, Written Properly

**Feature: Merchant Onboarding**
- *User story:* As a new merchant, I want to submit my business documents and get verified, so that I can start accepting payments.
- *Acceptance criteria:* PAN and GST numbers are validated against their expected formats; KYC documents are collected before the merchant account is activated; a merchant cannot go live without passing all mandatory checks.
- *NFR:* Document upload must support files up to a defined size limit and complete within a reasonable time on a typical mobile connection.

**Feature: Payment Initiation**
- *User story:* As a customer, I want to pay for my order using UPI, so that I don't have to enter card details.
- *Acceptance criteria:* A payment request with a valid, positive integer amount and a supported currency creates a transaction in `INITIATED` state; an invalid amount (zero, negative, non-integer paise) is rejected with a clear error before any bank call is made.
- *NFR:* Payment initiation API responds within a defined latency target (e.g., under 300ms for the initiation call itself, excluding the bank's own response time).

**Feature: Refund**
- *Acceptance criteria:* A refund cannot exceed the original transaction's remaining refundable amount; a refund on an already-fully-refunded transaction is rejected; the refund reference is permanently linked to the original transaction.

**Feature: Webhook**
- *Acceptance criteria:* Every state-changing event fires exactly one logical webhook (duplicates are marked as such via a delivery-attempt counter, not treated as new events); webhook delivery is retried on failure using a backoff schedule; each webhook payload is signed so the receiver can verify it genuinely came from the PAPG.

Requirements for Payment Status, Settlement, Reconciliation, Reports, and Dashboard follow the same shape — user story, checkable acceptance criteria, and relevant NFRs — and are expanded further in Parts 4, 9, 15, and 24.

## 6.3 Worked Example: One Requirement, Traced Through Every Document Layer

Section 6.1's table names five document types as if they're independent artifacts. In a real project they're not — each one narrows the previous one, and losing track of that chain is exactly how a developer ends up building the wrong thing correctly. Here's one real requirement, followed from the vaguest business statement down to the exact test that proves it's done.

| Layer | What It Actually Says |
|---|---|
| **BRD** | "Customers who return a physical product should get their money back without needing to contact support, and Finance needs this to never allow a refund larger than what was actually collected." |
| **PRD** | "Merchants can issue a full or partial refund on any successful payment, directly from the transaction detail screen, with the remaining refundable amount always visible before they confirm." |
| **FRD** | `POST /v1/payments/{id}/refund` accepts an optional `amount` (Part 18.3); if omitted, refunds the full remaining balance; if present, must not exceed `original_amount − sum(previous_refunds)`; returns `422 REFUND_EXCEEDS_REMAINING_AMOUNT` otherwise (Part 7.6). |
| **Acceptance Criteria** | Two partial refunds that together equal the original amount leave the transaction `PARTIALLY_REFUNDED` until the sum reaches the full amount, then `REFUNDED` — never silently allowed past 100%. |
| **Test Case (Part 25.6)** | "Two partial refunds summing to the full amount → transaction correctly shows fully refunded." |

**Why tracing this chain matters more than writing any one layer well:** the BRD's business language ("never allow a refund larger than what was collected") is the actual *reason* the FRD's specific inequality (`amount ≤ original_amount − sum(previous_refunds)`) exists. A developer who only ever sees the FRD line, with no visibility into the BRD it traces back to, can "correctly" implement a slightly different inequality (e.g., checking against the *original* amount instead of the *remaining* amount) that passes a shallow read of the ticket while violating the actual business rule the moment a second partial refund is attempted. Requirements traceability — keeping this chain visible, not just the final FRD line — is what lets a reviewer catch that kind of drift before it ships, not after Finance notices the books don't balance.

## 6.4 What Belongs in an NFR That Beginners Usually Skip

Section 6.1 defines NFRs as "how well the system must perform." In practice, four categories of non-functional requirement get missed most often on a first pass at spec'ing a payment feature, precisely because none of them show up if you only think about the happy-path user story:

| NFR Category | Easy-to-Miss Example for a Payment Feature | Where This Guide Covers the "Why" |
|---|---|---|
| **Idempotency** | "Retrying this endpoint with the same key must never create a second side effect" — often assumed rather than written down as an explicit, testable requirement | Part 5.5 |
| **Auditability** | "Every manual refund issued by an internal support agent must be attributable to that specific agent, permanently" — easy to forget until a compliance audit asks for it | Part 7.14, Part 12 |
| **Data residency** | "This data must never be written to a database instance outside India" — a requirement that has nothing to do with what the feature *does* and everything to do with where it's allowed to run | Part 9.9 |
| **Backward compatibility** | "This API change must not break a merchant integration that hasn't updated its client code yet" — a requirement about the *absence* of a visible change, which is easy to leave unstated because there's nothing to demo | Part 9.3 |

A PRD or FRD that only specifies what a feature does, with none of the above, is describing a demo — not a production requirement for a system that moves real money.

---
