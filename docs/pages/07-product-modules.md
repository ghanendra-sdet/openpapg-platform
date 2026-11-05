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

**KYC is the identity check. AML is the ongoing behavioral check — they are not the same module [REGULATORY — verify current text directly against RBI's KYC Master Direction and the Prevention of Money Laundering Act (PMLA), 2002 before citing]:** KYC answers "is this merchant who they claim to be, once, at onboarding." AML (Anti-Money Laundering) answers a different, continuous question: "does this merchant's *ongoing transaction behavior* look like it's being used to launder money," and it doesn't stop once onboarding is complete.

| AML Concept | What It Actually Requires |
|---|---|
| **Risk-Based Customer Due Diligence (CDD)** | Classify merchants into risk categories (not a flat one-size-fits-all check) and calibrate how much scrutiny each category gets — a high-risk-category merchant genuinely needs deeper checks than a low-risk one. |
| **Enhanced Due Diligence (EDD)** | Extra scrutiny for higher-risk merchants — larger transaction volumes, higher-risk business categories, or other flagged factors. |
| **Beneficial Ownership** | Identifying the *real* human(s) who ultimately own/control a merchant entity, not just the entity's registered name — a shell company's registered director isn't necessarily who actually controls it. |
| **Sanctions / PEP Screening** | Checking merchants (and, depending on scope, high-value transaction counterparties) against sanctions lists and Politically Exposed Person lists — a PAPG cannot simply not check this and claim it wasn't its job. |
| **Ongoing Transaction Monitoring** | Watching for patterns that don't match a merchant's declared business profile (e.g., a small stated retail business suddenly processing volumes consistent with something else entirely). |
| **STR (Suspicious Transaction Report)** | A formal report filed with the Director, FIU-IND (Financial Intelligence Unit – India), when a transaction pattern looks suspicious or when adequate CDD can't be completed for a customer — this is a *filing obligation*, not an internal decision the PAPG can simply resolve by closing the account quietly. |

**Why this belongs in the architecture, not just the compliance team's policy binder:** ongoing transaction monitoring and STR triggers need to be wired into the same event stream the fraud/risk engine (Part 7.11) already consumes — AML and fraud detection look at overlapping signals (velocity, unusual patterns) for different legal reasons, and a PAPG that builds fraud detection without also routing AML-relevant signals to a compliance review queue has built half the required system.

**Worked example: a realistic onboarding rejection, traced through both modules [ILLUSTRATIVE]** — "Bright Traders Pvt Ltd" applies to onboard as a merchant, submitting a PAN, a GST certificate, and a cancelled cheque for its settlement bank account.

```mermaid
flowchart TD
    A["Application submitted:<br/>PAN + GST + bank proof"] --> B{"7.1: Format valid?<br/>PAN/GST regex checks"}
    B -->|No| R1["Rejected immediately —<br/>never reaches KYC review"]
    B -->|Yes| C{"7.2: Government database lookup —<br/>does the PAN's registered name<br/>match the GST certificate's name?"}
    C -->|Mismatch| D["Flagged for manual KYC review,<br/>not auto-rejected"]
    C -->|Match| E{"7.2: Beneficial ownership check —<br/>who actually controls this entity?"}
    D --> E
    E -->|Clean| F["Merchant status: ACTIVE"]
    E -->|Sanctions/PEP hit| R2["Rejected — compliance-driven,<br/>not a data-quality issue"]
```

In this scenario, Bright Traders' PAN-registered name is "Bright Traders Private Limited" but its submitted GST certificate reads "Bright Trader's Pvt. Ltd." — close enough for a human to recognize instantly, but a mismatch for an exact-string automated check. **This is exactly why 7.2 specifies both an automated check *and* a manual review fallback**, not automated verification alone: an automated-only pipeline would either incorrectly reject a legitimate business over a punctuation difference, or — worse, if built too permissively to avoid that — incorrectly treat "close enough" as "verified" and weaken the check for everyone. The manual review queue this mismatch falls into is the same queue Part 7.1's monitoring metric ("documents pending review") is tracking — a queue that grows unboundedly is a sign either the automated matching is too strict (generating false mismatches) or onboarding volume has outgrown the reviewer headcount, and those two root causes call for different fixes.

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
  - **Cards:** Support the two-step authorize-then-capture flow; support 3D Secure authentication as mandated by RBI for card-not-present transactions **[REGULATORY — verify current requirement at rbi.org.in]** — see the dedicated breakdown below.
  - **Net Banking:** Redirect flow to the issuing bank's own portal and back.
  - **Wallets:** Integration with each supported wallet provider's own API.
- **QA scenarios:** Each method's specific failure modes are tested independently (wrong UPI PIN vs. expired card vs. wallet insufficient balance are different code paths with different correct behaviors).

**Who's who in a card payment, structurally [ILLUSTRATIVE — relationships, not one specific transaction's message flow]:**

```mermaid
flowchart LR
    Cardholder([Cardholder]) --> Merchant([Merchant])
    Merchant --> PG["PG<br/>captures & routes"]
    PG --> PA["PA<br/>Part 3.1"]
    PA --> Acquirer["Acquirer<br/>merchant-side bank"]
    Acquirer --> Network["Card Network<br/>Visa / Mastercard / RuPay"]
    Network --> Issuer["Issuer<br/>cardholder's bank"]
```

| Role | Who Does What |
|---|---|
| **Cardholder** | Owns the card, authenticates the transaction |
| **Merchant** | Sells the goods/service |
| **PG** | Technology layer — captures and routes the request (Part 3.1) |
| **PA** | Licensed entity — holds funds in transit (Part 3.1, 3.2) |
| **Acquirer** | The bank connected to the merchant/PA side |
| **Card Network** | Routes the request between acquirer and issuer, sets scheme rules (Part 2.6) |
| **Issuer** | The cardholder's own bank — authenticates and authorizes |

**The full card lifecycle, before drilling into any one stage:** a card payment is five distinct stages, each owned by a different party, not one undifferentiated "card payment" step:

```mermaid
sequenceDiagram
    actor Customer
    participant Merchant
    participant PG as PG / PA
    participant Acquirer
    participant Network as Card Network
    participant Issuer

    rect rgba(11, 102, 194, 0.06)
    note right of Customer: AUTHENTICATION
    Customer->>Merchant: Enters card details
    Merchant->>PG: Forwards for authentication (3DS - see below)
    PG->>Issuer: Authentication request
    Issuer-->>PG: Authenticated ✓
    end
    rect rgba(217, 119, 6, 0.06)
    note right of Customer: AUTHORIZATION
    PG->>Acquirer: Authorization request
    Acquirer->>Network: Route to network
    Network->>Issuer: Route to issuer
    Issuer-->>Network: Approved, funds held
    Network-->>Acquirer: Approved
    Acquirer-->>PG: AUTHORIZED
    end
    rect rgba(5, 150, 105, 0.06)
    note right of Customer: CAPTURE
    Merchant->>PG: Capture (e.g., on order shipment)
    PG->>Acquirer: Capture request
    Acquirer-->>PG: Captured — funds now move, not just held
    end
    rect rgba(124, 58, 237, 0.06)
    note right of Customer: CLEARING
    Acquirer->>Network: Clearing file (batched with other transactions)
    Network->>Issuer: Clearing file
    end
    rect rgba(220, 38, 38, 0.06)
    note right of Customer: SETTLEMENT
    Issuer->>Network: Interbank settlement
    Network->>Acquirer: Interbank settlement
    Acquirer->>PG: Funds reach the nodal account (Part 3.2)
    end
```

<div class="diagram-legend"><strong>Legend:</strong> each colored band is one stage, owned by a different party — the diagram deliberately does not compress them into fewer boxes, because a QA scenario or a bug report needs to be able to say which one of the five actually failed.</div>

**Why five stages, not one:** each stage can fail independently, with a different correct system response. Authentication failing (wrong OTP) is not the same bug class as authorization failing (issuer declines) — Part 4.3's "Card Authentication Succeeds, Authorization Fails" scenario exists specifically because collapsing these into one step makes that entire failure class invisible. Capture failing after a successful authorization means held funds that were never actually taken — a real customer-facing problem if forgotten (Part 25.4). Clearing and settlement are typically invisible to the PAPG's own application logic (they happen between the acquirer, network, and issuer on their own batch schedule) but are exactly why "authorized" and "money actually in the nodal account" can be separated by real time — reinforcing 4.1.1's message-flow-vs-money-flow point.

**3D Secure, concretely [REGULATORY/TECHNICAL — verify the current mandate text at rbi.org.in and the current EMVCo spec version at emvco.com before citing]:** RBI has required a second authentication factor beyond just the card number for card-not-present transactions since well before "3D Secure" became the industry's common name for it — this is RBI's own **Additional Factor of Authentication (AFA)** requirement, which the global EMV 3-D Secure protocol happens to satisfy. This is a closer look specifically at the **AUTHENTICATION** stage above — the actual message flow, once a card number is entered:

```mermaid
sequenceDiagram
    participant Customer
    participant Merchant as Merchant Checkout
    participant TDS as 3DS Server (PG/PA side)
    participant DS as Directory Server
    participant ACS as Issuer's ACS
    Customer->>Merchant: Enters card details
    Merchant->>TDS: Initiate authentication
    TDS->>DS: Transaction + device data
    DS->>ACS: Route to the card's issuing bank
    alt Low-risk, high-confidence transaction
        ACS-->>DS: Frictionless approval
        DS-->>TDS: Authenticated, no challenge needed
    else Risk score above threshold
        ACS-->>Customer: Challenge (OTP / bank app approval / biometric)
        Customer->>ACS: Completes challenge
        ACS-->>DS: Authentication result
        DS-->>TDS: Authenticated (or failed)
    end
    TDS->>Merchant: Proceed to authorization
```

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Authentication ≠ Authorization.</strong> They are two separate steps, handled by two separate parties. The issuer's ACS only confirms "this really is the cardholder" — it says nothing about whether the issuer will actually approve the money movement. A successful 3DS challenge does not guarantee a successful authorization.</p>
</div>

The key point for a PAPG's own architecture: authentication and authorization being separate is why the state machine (Part 5) needs a distinct `AUTHENTICATION_PENDING` state ahead of `AUTHORIZATION_PENDING`, not one combined "verifying" state — otherwise it becomes impossible to write a QA scenario that separates "3DS passed, authorization declined" from "3DS itself failed," even though those are two completely different failure modes with different customer-facing messages.

**Recurring payments: NACH vs. UPI AutoPay [REGULATORY — verify current thresholds at rbi.org.in before citing, as this framework has been actively updated]:** a PAPG supporting subscriptions/EMIs/SIPs needs to model two genuinely different mandate mechanisms, both governed by RBI's e-mandate framework for recurring payments:

| | **NACH / Bank e-Mandate** | **UPI AutoPay** |
|---|---|---|
| Registered against | The customer's bank account directly | The customer's UPI ID (VPA) |
| Who executes each debit | The bank, per the standing mandate | The customer's UPI app / PSP bank, per the standing mandate |
| Typical use | EMIs, insurance premiums, mutual fund SIPs — often larger-value, less "app-native" | Subscriptions, OTT, smaller recurring merchant charges — natively UPI-first |
| First debit | Requires full Additional Factor Authentication | Requires full Additional Factor Authentication |
| Subsequent debits under the standing limit | No fresh AFA required each time | No fresh AFA required each time |

Both mechanisms share the same core AFA-exemption principle: below a defined per-transaction threshold, only the *first* debit under a mandate needs full customer authentication — every debit after that runs automatically, provided the customer receives a notification ahead of each debit (a pre-debit notification window is itself an RBI requirement, not optional UX polish) and can cancel the mandate at any time. **A PAPG must never treat "recurring" as exempt from the debit-notification and cancellation requirements just because AFA itself is skipped for later debits** — those are two separate compliance obligations, and dropping either one is a real, auditable gap, not a UX shortcut.

**The NACH mandate lifecycle, concretely [INDUSTRY — verify current process/timelines directly against NPCI's own NACH documentation before citing]:** a PAPG's mandate module needs to model this as a real sequence of states, not a single "active/inactive" flag:

```text
Customer consents to the mandate (amount, frequency, validity period)
   ↓
Request forwarded through NPCI to the customer's bank
   ↓
Bank verifies and links the mandate to the customer's account,
issuing a UMRN (Unique Mandate Reference Number) — mandatory on
every subsequent transaction, amendment, and cancellation referencing
this mandate
   ↓
Recurring debits execute on schedule, each preceded by the
pre-debit notification described above
   ↓
Cancellation: customer requests cancellation (via the merchant/PAPG
or directly with their bank) — commonly reported as needing at least
a few working days' lead time before the next scheduled debit to
take effect reliably
```

**Why the UMRN matters architecturally:** it's the one identifier that ties every debit, amendment, and eventual cancellation back to the same originating mandate — a PAPG that doesn't persist it as a first-class field on its own mandate/subscription record will struggle to answer "which debits belonged to this specific customer authorization" during a dispute or an audit.

## 7.6 Refund Management & Reversal Management

- **Purpose:** Handle giving money back, correctly and traceably.
- **Functional requirements:** Support full and partial refunds; enforce that total refunds never exceed the original amount; support reversal of unfinished (authorized-but-not-captured) payments.
- **DB entities:** `refunds`, linked to the original `payments` record — never edits the original record.
- **QA scenarios:** Two partial refunds that together equal the full amount are both processed correctly and the transaction is then marked fully refunded, not left ambiguous.

```mermaid
sequenceDiagram
    actor Merchant
    participant PA as PA/PG
    participant Ledger
    participant Network as Acquirer/Network
    actor Customer

    Merchant->>PA: POST /payments/{id}/refund (Part 18.3)
    PA->>PA: Validate — does this exceed the remaining refundable amount?
    alt Valid
        PA->>Ledger: Record refund entry (never edits the original payment)
        PA->>Network: Initiate refund to the original payment method
        Network-->>Customer: Funds returned
        PA-->>Merchant: Webhook: payment.refunded
        Note over PA: Reconciliation (Part 15) later confirms<br/>the network's own records agree
    else Invalid (exceeds remaining amount)
        PA-->>Merchant: 422 REFUND_EXCEEDS_REMAINING_AMOUNT
    end
```

**Why the refund always returns to the *original* payment method, not a generic bank transfer:** this isn't just a UX convention — many networks and RBI's own consumer-protection expectations treat "refund to source" as the default, safest path, since it doesn't require separately re-verifying a totally different destination account belongs to the same customer.

## 7.7 Webhook Management

- **Purpose:** Reliably notify merchants of transaction events asynchronously.
- **Functional requirements:** Sign every payload (so the merchant can verify authenticity); retry failed deliveries with exponential backoff; provide a way for merchants to replay/re-fetch missed events.
- **Security:** Use a shared secret (HMAC signature) so merchants can reject forged webhook calls.
- **QA scenarios:** A merchant's endpoint returning `500` triggers retries on a backoff schedule, not an immediate abandon; after retries are exhausted, the event is still queryable via API so nothing is permanently lost.
- **Failure scenarios:** Merchant endpoint down for hours — the retry schedule and eventual dead-letter handling (Part 9) must not silently drop the notification.

```mermaid
flowchart TD
    A[Payment event occurs] --> B[PA/PG sends signed webhook]
    B --> C{Merchant endpoint responds 2xx?}
    C -->|Yes| D[Delivered ✓]
    C -->|No / timeout| E[Retry after backoff]
    E --> C
    E -.after N attempts.-> F[Dead-letter queue]
    F --> G[Still queryable via API — Part 18]
    F --> H[Ops alerted: retry queue depth, Part 13.2]
```

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Successful webhook delivery is not the same thing as financial truth.</strong> A webhook confirms "the merchant's server acknowledged receiving this message" — it says nothing about whether the underlying bank/network record actually agrees. A webhook can be delivered flawlessly for a payment that later turns out to be a duplicate, or fail to deliver at all for a payment that genuinely succeeded. <strong>Reconciliation (Part 15) is the only process that actually checks against the bank's own record</strong> — a merchant integration that treats "I got the webhook" as the final word, with no reconciliation behind it, has no independent way to ever catch scenario 7 from Part 8 (customer debited, merchant never notified).</p>
</div>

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

**Inside the card-network chargeback path: representment, pre-arbitration, arbitration [INDUSTRY — exact windows and fees are set by each card network's own operating regulations, which are licensed documents, not fully public; the figures below are commonly-reported industry figures, not sourced from an official Visa/Mastercard rulebook, and must be verified against the current signed network agreement before being relied on]:** a card chargeback isn't necessarily final the moment it's raised — there's a whole appeal-like process behind it that a PAPG's dispute module needs to model as real, distinct states, not a single "disputed" flag:

| Stage | What happens | Who acts | Commonly-reported window |
|---|---|---|---|
| **Chargeback raised** | The issuer forces the reversal, on the cardholder's complaint | Issuer, on the customer's behalf | — |
| **Representment** | The merchant (via the acquirer/PA) submits evidence to fight the chargeback | Merchant / acquirer / PA | Often reported as roughly 20–45 days, network-dependent |
| **Pre-arbitration** | If the issuer disagrees with the representment outcome, it can reopen the case with new evidence | Issuer | Often reported as roughly 30 days |
| **Arbitration** | An unresolved dispute escalates to the card network itself for a final, binding ruling | Card network | Final stage — the losing side is typically billed a real case-filing fee by the network |

**Why this matters for the PAPG's dispute state machine:** `WON` and `LOST` (from the status list above) are each reachable from *multiple* points in this chain — a merchant can win at representment and the story ends there, or win at representment and still lose later if the issuer escalates to pre-arbitration and then arbitration. A dispute record that only stores one flat status without preserving *which stage* produced that status makes it impossible to later analyze where the PAPG's own evidence-submission process is actually losing cases.

## 7.13 Reporting

- **Purpose:** Give merchants and internal teams visibility — transaction reports, settlement reports, tax-relevant statements.
- **Functional requirements:** Support date-range filtering, export (CSV/PDF), and role-based access to sensitive fields.
- **The report types a merchant actually asks for, concretely:**

| Report | Answers | Typical Consumer |
|---|---|---|
| **Transaction Report** | "Every payment attempt in this date range, with its final status" | Merchant finance team, reconciling against their own sales records |
| **Settlement Report** | "What did I actually receive, and what was deducted to get there" (Part 16.2's gross/fee/net breakdown) | Merchant finance team, matching against their bank statement |
| **GST/Tax Invoice Report** | "What GST did the PA charge on its own fees, so I can claim input tax credit" — a separate document from the settlement report, since it concerns the *fee's* tax treatment, not the underlying transaction | Merchant's accounting/compliance function |
| **Chargeback/Dispute Report** | "Which of my transactions are currently disputed, and at what stage" (Part 7.12) | Merchant operations, deciding where to focus evidence-gathering effort |
| **Refund Report** | "Every refund issued in this period, against which original transaction" | Merchant finance team, reconciling returns |

**Why the GST/Tax Invoice Report can't just be folded into the Settlement Report:** the settlement report answers "how much money moved and why." The GST report answers a narrower, filing-relevant question — exactly how much tax was charged on the PA's *own* fee — and a merchant's accounting team needs it in a shape their tax filing software or CA can consume directly, not buried as one column inside a much larger settlement export. This is the same distinction Part 15.3 draws between a generic "Settlement Mismatch" and the narrower "GST Mismatch" category tracked separately.

- **QA scenarios:** A report's date-range filter is inclusive of both boundary timestamps and correctly handles the timezone-boundary edge case from Part 8, scenario 17 (Part 25.12); an export containing sensitive fields (full bank account numbers, unmasked card BINs) respects the same RBAC tier (Part 7.3) as the underlying dashboard view, not a looser one just because it's a file download.

## 7.14 Notifications, Configuration, Admin Console, Merchant Dashboard, Operations Dashboard, Audit Logs

These supporting modules are described together since their patterns are similar:
- **Notifications:** Email/SMS to merchants and customers for key events (payment success, settlement completed).
- **Configuration:** Per-merchant settings (fee %, enabled methods, settlement cycle) stored centrally, cached for performance (Part 10), invalidated correctly when changed.
- **Admin Console / Operations Dashboard:** Internal tooling for support and operations staff — must enforce RBAC (7.3) strictly, since this is where the highest-privilege actions (manual refund, merchant suspension) happen.
- **Merchant Dashboard:** The merchant-facing UI — see Part 19 for detailed screen-by-screen design.
- **Audit Logs:** An immutable record of *who did what, when* — every manual refund, every merchant status change, every settings edit. Essential for both security investigations and regulatory audits.

**What an audit log entry actually needs to contain [ILLUSTRATIVE]** — "log everything" is not a design; a usable audit trail needs a consistent shape every entry follows:

```json
{
  "audit_id": "aud_7x2k9m",
  "actor_id": "user_support_442",
  "actor_role": "support_agent",
  "action": "payment.manual_refund_issued",
  "target_type": "payment",
  "target_id": "pay_x9y8z7",
  "before": { "status": "success" },
  "after": { "status": "refunded", "refund_id": "rfnd_m4n5o6" },
  "reason": "Customer reported item not delivered - ticket #8821",
  "ip_address": "203.0.113.42",
  "occurred_at": "2026-01-20T14:12:03Z"
}
```

**Why `before`/`after` and a mandatory `reason` field matter, specifically:** an audit log that only records "refund issued" without the prior state can't answer "was this action even allowed from that starting state" after the fact — exactly the kind of question a security investigation or an RBI audit (Part 13.1) asks. A `reason` field that's optional in the schema will, in practice, end up empty on the entries an investigator most needs explained; making it mandatory at the API level (reject the action if it's missing) is a cheap way to guarantee the audit trail is actually useful later, not just technically present.

---
