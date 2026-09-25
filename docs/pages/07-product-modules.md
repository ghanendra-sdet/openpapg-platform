# PART 7 — Complete Product Module Breakdown

Below, every module a real PAPG platform needs is described with: purpose, primary users, core functional requirements, representative APIs, key database entities, events it emits, security considerations, QA focus areas, realistic failure scenarios, what should be monitored, and its dependencies on other modules. The most central modules (Payment Initiation/Processing, Merchant Management, Ledger, Webhooks) get full depth; the remaining modules are covered concisely but completely enough to design and test each one.

## 7.1 Merchant Management & Onboarding

- **Purpose:** Register, verify, and manage the businesses using the platform.
- **Users:** Merchant admins, internal Operations/Compliance staff.
- **Functional requirements:** Collect business details, KYB documents, bank account for settlement; run verification checks; support merchant status (`PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED`); allow configuration of settlement cycle, fee structure, and enabled payment methods.
- **APIs (illustrative):** `POST /merchants`, `GET /merchants/{id}`, `PATCH /merchants/{id}/status`.
- **DB entities:** `merchants`, `merchant_documents`, `merchant_bank_accounts`, `merchant_settings`.
- **Events:** `merchant.created`, `merchant.activated`, `merchant.suspended`.
- **Security:** Documents (PAN, GST certificates, bank proof) are sensitive PII — encrypt at rest, restrict access by role.
- **QA scenarios:** Duplicate PAN/GST rejected; merchant cannot accept payments before activation; suspending a merchant immediately blocks new payment initiation but does not affect already-completed settlements.
- **Failure scenarios:** Document verification service unavailable — onboarding should queue, not silently fail.
- **Monitoring:** Time-to-activation, rejection rate, documents pending review.
- **Depends on:** KYC module (7.2), Configuration module (7.14).

<div class="diagram-block">
  <img src="../assets/images/merchant_management_lifecycle_and_mdr_animated.svg" alt="Animated merchant onboarding lifecycle and MDR fee flow diagram" loading="lazy">
  <p class="diagram-caption">The merchant lifecycle from application through activation, and where the fee (MDR) is applied. <a href="../assets/images/merchant_management_lifecycle_and_mdr_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

## 7.2 KYC (Know Your Customer / Business)

- **Purpose:** Verify the real-world identity of merchants (and, depending on scope, high-value customers) to prevent fraud and comply with regulation.
- **Functional requirements:** Support multiple document types; support both automated verification (e.g., PAN/GST format + government database lookups) and manual review fallback.
- **QA scenarios:** Invalid document format rejected at upload; expired documents flagged; a merchant with an unresolved KYC flag cannot be activated regardless of other steps being complete.
- **Security:** This is some of the most sensitive data in the whole platform — apply the strictest access controls and audit logging (see Part 12) to every read of KYC data.

## 7.3 User Management, Authentication, Authorization / RBAC

- **Purpose:** Control who can log in and what they're allowed to do — both merchant-side users and internal PAPG staff.
- **Functional requirements:** Support login (password + MFA), session management, and **Role-Based Access Control (RBAC)** — e.g., a "Merchant Viewer" role can see transactions but not issue refunds; a "Merchant Admin" can do both; an internal "Support Agent" role can view but never directly move money.
- **QA scenarios:** A user without refund permission gets a `403 Forbidden` when attempting a refund via direct API call, even if the UI correctly hides the button (never trust the frontend alone to enforce permissions).
- **Security:** Passwords hashed with a strong, slow algorithm (never plain text or fast general-purpose hashes); sessions expire; MFA available at minimum for high-privilege roles.

## 7.4 Payment Initiation & Processing

- **Purpose:** The core engine — accepts a payment request, routes it, and drives it through the state machine (Part 5) to a terminal state.
- **Functional requirements:** Validate the request (amount, currency, merchant, payment method); create the transaction record; route to the correct payment-method adapter; handle the response (or lack of one) correctly per Part 4's scenario table.
- **APIs (illustrative):** `POST /payments`, `GET /payments/{id}`, `GET /payments/{id}/status`.
- **DB entities:** `payments`, `payment_attempts` (a payment can have multiple attempts if retried), `payment_events` (an append-only history of every state change).
- **Events:** `payment.initiated`, `payment.success`, `payment.failed`, `payment.pending`.
- **Security:** Never log raw card numbers or CVVs; use tokenization (Part 12) wherever the raw card data would otherwise need to be stored or passed around.
- **QA scenarios:** All scenarios from Part 4.3; all illegal transitions from Part 5.3's matrix are rejected.
- **Monitoring:** Success rate by payment method, average latency, timeout rate.
- **Depends on:** Payment Method Management (7.5), Ledger (7.11), Webhook Management (7.10).

## 7.5 Payment Method Management (UPI, Cards, Net Banking, Wallets)

- **Purpose:** Encapsulate the specific technical integration details of each payment rail behind a common internal interface, so the core Payment Processing module (7.4) doesn't need to know UPI-specific vs. card-specific logic directly.
- **Functional requirements per method:**
  - **UPI:** Support both "Collect" (merchant requests, customer approves in their app) and "Intent/QR" (customer scans/clicks and pays directly) flows.
  - **Cards:** Support the two-step authorize-then-capture flow; support 3D Secure / OTP-based authentication as mandated by RBI for card-not-present transactions **[REGULATORY — verify current requirement]**.
  - **Net Banking:** Redirect flow to the issuing bank's own portal and back.
  - **Wallets:** Integration with each supported wallet provider's own API.
- **QA scenarios:** Each method's specific failure modes are tested independently (wrong UPI PIN vs. expired card vs. wallet insufficient balance are different code paths with different correct behaviors).

## 7.6 Refund Management & Reversal Management

- **Purpose:** Handle giving money back, correctly and traceably.
- **Functional requirements:** Support full and partial refunds; enforce that total refunds never exceed the original amount; support reversal of unfinished (authorized-but-not-captured) payments.
- **DB entities:** `refunds`, linked to the original `payments` record — never edits the original record.
- **QA scenarios:** Two partial refunds that together equal the full amount are both processed correctly and the transaction is then marked fully refunded, not left ambiguous.

## 7.7 Webhook Management

- **Purpose:** Reliably notify merchants of transaction events asynchronously.
- **Functional requirements:** Sign every payload (so the merchant can verify authenticity); retry failed deliveries with exponential backoff; provide a way for merchants to replay/re-fetch missed events.
- **Security:** Use a shared secret (HMAC signature) so merchants can reject forged webhook calls.
- **QA scenarios:** A merchant's endpoint returning `500` triggers retries on a backoff schedule, not an immediate abandon; after retries are exhausted, the event is still queryable via API so nothing is permanently lost.
- **Failure scenarios:** Merchant endpoint down for hours — the retry schedule and eventual dead-letter handling (Part 9) must not silently drop the notification.

## 7.8 Settlement

- **Purpose:** Move net funds from the nodal account to each merchant's real bank account, on schedule. Full detail in Part 24.

## 7.9 Reconciliation

- **Purpose:** Verify internal records match the bank's own records. Full detail in Part 15.

## 7.10 Ledger

- **Purpose:** The permanent, auditable financial record of record. Full detail in Part 21.

## 7.11 Risk & Fraud

- **Purpose:** Detect and block suspicious transactions before (or shortly after) they complete.
- **Functional requirements:** Real-time rule-based scoring (velocity checks — "too many transactions from this card in 10 minutes"), device/IP reputation, configurable thresholds that route a transaction to `APPROVE`, `CHALLENGE` (extra verification), or `BLOCK`.
- **QA scenarios:** A transaction just above the block threshold is blocked; just below is challenged, not silently approved; legitimate customers aren't excessively blocked (false-positive rate is a real, measurable metric to track).

<div class="diagram-block">
  <img src="../assets/images/inline_fraud_risk_engine_animated.svg" alt="Animated real-time fraud and risk scoring engine diagram" loading="lazy">
  <p class="diagram-caption">A transaction flowing through the APPROVE / CHALLENGE / BLOCK decision engine in real time. <a href="../assets/images/inline_fraud_risk_engine_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

## 7.12 Dispute / Chargeback

- **Purpose:** Manage the formal process when a customer's bank forces a reversal, or when a customer raises a complaint about a specific UPI transaction through the network's own dispute channel.
- **Functional requirements:** Track dispute status (`OPENED`, `EVIDENCE_SUBMITTED`, `WON`, `LOST`); hold the disputed amount from settlement until resolved; notify the merchant with clear deadlines for submitting evidence.

**Two distinct dispute paths a real PAPG has to support, not one [INDUSTRY]:**

| Path | Who raises it | Where it's actually handled | Resolution window |
|---|---|---|---|
| **Card network chargeback** | Customer, via their issuing bank | The card network's own chargeback/arbitration process, using standardized reason codes, with the PAPG sitting on the acquirer side | Weeks, not days — evidence cycles between issuer, acquirer, and merchant |
| **UPI complaint via UDIR** | Customer, often directly from their PSP app | NPCI's own centralized dispute platform — not a generic support ticket the PAPG can resolve unilaterally | Fixed by NPCI's own TAT schedule (below), not negotiable per-merchant |

**NPCI's UDIR (Unified Dispute and Issue Resolution) [REGULATORY/INDUSTRY — NPCI-operated system; verify the current TAT table directly at npci.org.in before citing]:** launched in 2020 as an automated, API-driven replacement for the old manual, file-based way UPI complaints used to get resolved between banks. A PAPG that touches UPI should raise and track disputes through UDIR's API rather than inventing its own ad-hoc process, because NPCI's official Turn-Around-Times apply regardless of what the PAPG's own internal SLA promises:

| Dispute Type | Typical NPCI TAT |
|---|---|
| Transaction failed at the bank/switch but the customer was still debited | 1–3 working days (many are auto-reversed before a human-driven dispute is even needed) |
| Suspected fraud or a genuinely contested transaction requiring investigation | 10–15 working days |

- **QA scenarios:** A UDIR-raised dispute's status changes are reflected back into the PAPG's own dispute record (via webhook or scheduled poll against NPCI/the sponsor bank), not left to silently drift out of sync with the network's own state; a dispute that has crossed its expected TAT is surfaced to Operations as overdue rather than sitting unmonitored; a merchant cannot see or act on a UDIR-side dispute's raw NPCI reference before it's been correctly linked back to the original internal `payment_id`.

## 7.13 Reporting

- **Purpose:** Give merchants and internal teams visibility — transaction reports, settlement reports, tax-relevant statements.
- **Functional requirements:** Support date-range filtering, export (CSV/PDF), and role-based access to sensitive fields.

## 7.14 Notifications, Configuration, Admin Console, Merchant Dashboard, Operations Dashboard, Audit Logs

These supporting modules are described together since their patterns are similar:
- **Notifications:** Email/SMS to merchants and customers for key events (payment success, settlement completed).
- **Configuration:** Per-merchant settings (fee %, enabled methods, settlement cycle) stored centrally, cached for performance (Part 10), invalidated correctly when changed.
- **Admin Console / Operations Dashboard:** Internal tooling for support and operations staff — must enforce RBAC (7.3) strictly, since this is where the highest-privilege actions (manual refund, merchant suspension) happen.
- **Merchant Dashboard:** The merchant-facing UI — see Part 19 for detailed screen-by-screen design.
- **Audit Logs:** An immutable record of *who did what, when* — every manual refund, every merchant status change, every settings edit. Essential for both security investigations and regulatory audits.

---
