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

---
