# PART 4 — The Complete Payment Lifecycle

## 4.1 The Full Chain, End to End

```text
Customer
   ↓  (clicks "Pay")
Merchant Website/App
   ↓
Frontend (checkout UI)
   ↓
Backend (merchant's server creates an Order)
   ↓
Payment Gateway (captures & encrypts payment details, routes the request)
   ↓
Payment Aggregator (accepts the funds into the nodal account)
   ↓
Payment Method Rail (UPI / Card Network / Net Banking / Wallet)
   ↓
Payment Network / Switch (NPCI, Visa, Mastercard, or the bank's own systems)
   ↓
Issuer (customer's bank — authenticates & debits)
   ↓
Response travels back up the same chain
   ↓
Webhook (PAPG notifies the merchant's backend asynchronously)
   ↓
Transaction State is updated (SUCCESS / FAILED / PENDING)
   ↓
Ledger entry recorded
   ↓
Settlement (later, in a batch)
   ↓
Reconciliation (later, verifying it all matches)
   ↓
Merchant sees the money in their real bank account
```

<div class="diagram-block">
  <img src="../assets/images/pg_e2e_sequence_and_state_machine.svg" alt="Animated end-to-end payment sequence and state diagram" loading="lazy">
  <p class="diagram-caption">The same chain as an animated sequence flow, paired with the state machine from Part 5. <a href="../assets/images/pg_e2e_sequence_and_state_machine.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Message flow and money flow are not the same thing.</strong> The chain above shows requests and responses — data moving between systems. The actual money doesn't move on the same schedule, or always along the exact same path. A "success" message can arrive in under a second; the money it describes might not actually settle into the merchant's bank account for a full business day (Part 3.2). Treating "the message says success" as interchangeable with "the money has arrived" is one of the most common design mistakes in this domain — see 4.1.1 below.</p>
</div>

### 4.1.1 Message Flow vs. Money Flow

Every diagram in this guide showing arrows between boxes — including the chain above — is a **message flow** diagram: it shows requests, responses, and notifications. It is *not* automatically also a diagram of when or how money physically moves. These are two separate things a PAPG has to track separately.

| | **Message Flow** | **Money Flow** |
|---|---|---|
| **What it shows** | API calls, responses, webhooks, status updates | Which account debits, which account credits, and when |
| **Speed** | Often sub-second to a few seconds | Ranges from "held, not moved" (a card authorization) to "next business day" (settlement) |
| **Where it's recorded** | `payment_events` (Part 21.3) — an audit trail of what was *communicated* | `ledger_entries` (Part 21.3) — a record of what *actually moved* |
| **Can they disagree?** | Yes — this is exactly Part 8's scenario 7 ("customer debited, transaction still pending"): the message flow says nothing happened, but the money flow already moved | — |

```mermaid
flowchart LR
    subgraph MSG["Message Flow (fast, request/response)"]
        direction LR
        C1[Customer] --> M1[Merchant] --> PG1[PG/PA] --> N1[Network] --> I1[Issuer] -.response.-> PG1 -.webhook.-> M1
    end
    subgraph MONEY["Money Flow (slower, on its own schedule)"]
        direction LR
        CustAcct[Customer's Account] -->|debit| Nodal[Nodal/Escrow Account] -->|T+1 settlement| MerchAcct[Merchant's Account]
    end
    MSG -.does not imply.-> MONEY
```

**Why this distinction matters architecturally:** a system that only tracks message flow (API responses, webhook delivery) has no way to independently catch the scenario where the money moved but the message didn't arrive, or the message said success but the money never actually settled. That independent check is reconciliation's entire job (Part 15) — reconciliation exists *specifically because* message flow and money flow can drift apart, and something has to compare them against each other rather than trusting either one alone.

**Worked example: the same gap, with real clock times [ILLUSTRATIVE]** — a customer pays ₹4,500 for a phone case via UPI at checkout:

| Clock Time | Message Flow Event | Money Flow Event |
|---|---|---|
| 6:42:03 PM | Customer taps "Pay ₹4,500" | — (nothing has moved yet) |
| 6:42:04 PM | `payment.initiated` recorded | — |
| 6:42:06 PM | Customer approves the UPI collect request in their banking app | Customer's issuing bank debits ₹4,500 internally |
| 6:42:07 PM | NPCI's success response reaches OpenPAPG; `payment.success` webhook fires; merchant ships the order | ₹4,500 is now sitting in OpenPAPG's nodal account (Part 3.2) — not yet the merchant's own account |
| Next business day, ~11:00 AM | Merchant's dashboard (Part 19.1) shows the settlement batch as processed | ₹4,410 net (after MDR) actually lands in the merchant's own bank account |

The **message** confirming this payment took about 4 seconds end to end — fast enough that the customer never notices the gap exists. The **money**, by contrast, took roughly 16 hours to actually become spendable in the merchant's own account. Both timelines are "correct" and nothing went wrong in either — this is simply what Part 3.2's escrow/nodal-account design and this section's message-vs-money distinction look like on a real clock, not just as an abstract diagram. A support agent telling a merchant "the payment succeeded" 4 seconds after checkout is telling the truth about the *message*; a merchant asking "is the money actually in my account yet" 4 seconds later is asking a genuinely different question, with a genuinely different, later answer.

## 4.2 Step-by-Step, Explained

1. **Customer clicks "Pay."** The frontend collects the payment method choice (UPI, card, etc.).
2. **Merchant backend creates an Order.** This records *intent*: "Customer wants to pay ₹999 for Order #1234." No money has moved yet.
3. **Payment Gateway captures details.** The customer's UPI ID, card number, or bank choice is captured securely (ideally the PG's own hosted fields/SDK, so the merchant's own servers never see raw card numbers — this matters hugely for security, covered in Part 12).
4. **Request is routed.** The PG picks the right adapter (UPI adapter, card-network adapter, etc.) and sends the authorization request onward.
5. **Issuer responds.** The customer's own bank checks balance/limit, runs fraud checks, and asks for authentication (UPI PIN, OTP, biometric).
6. **Response flows back.** Success, failure, or "still processing" flows back up through the network, the PG, and to the merchant.
7. **Webhook fires.** Because the customer's browser/app might already be closed by the time final confirmation arrives, the PAPG also sends a separate, asynchronous **webhook** — a server-to-server notification — to the merchant's backend, so the merchant's systems find out even if the customer never sees the final screen.
8. **State is recorded.** The transaction's status is written to the database as one of a small set of allowed values (Part 5 covers this precisely).
9. **Ledger entry is made.** A permanent, auditable record of exactly how much moved, from where, to where.
10. **Settlement happens later**, usually the next business day, in a batch (Part 24).
11. **Reconciliation happens after that**, comparing internal records against the bank's own records to catch any mismatch (Part 15).

## 4.3 What Happens in Every Realistic Scenario

For each of the following, this guide answers: **what happened → why → what the system should do → what status is stored → what the customer sees → what the merchant sees → what the backend does → what QA should verify → what should be logged.**

### Successful Payment
- **What/why:** Customer authenticated correctly, issuer approved, funds moved.
- **System should:** Mark `SUCCESS`, fire webhook, write ledger entry.
- **Status stored:** `SUCCESS` / `CAPTURED`.
- **Customer sees:** Green confirmation screen.
- **Merchant sees:** Webhook `payment.success`, order fulfilled.
- **Backend does:** Updates order status, triggers fulfillment.
- **QA verifies:** Correct amount, correct payment ID, webhook payload matches the actual transaction, idempotency (retrying the same request doesn't create a second charge).
- **Logs:** Transaction ID, amount, method, timestamp, bank reference number (UTR/RRN).

### Failed Payment
- **What/why:** Issuer explicitly declined — insufficient funds, wrong PIN, fraud block, expired card.
- **System should:** Mark `FAILED` immediately, no money should have moved, allow retry.
- **Customer sees:** Clear failure reason where possible ("Insufficient balance") — not a generic unhelpful error.
- **Merchant sees:** Webhook `payment.failed`.
- **QA verifies:** No ledger entry was created for a failed payment; the specific decline reason is preserved for support/debugging.

### Card Authentication Succeeds, Authorization Fails
- **What/why:** A card payment where the customer *does* complete 3D Secure/AFA correctly (Part 7.5) — proving they really are the cardholder — but the issuer then declines the actual authorization anyway (insufficient funds, a risk hold on the account, an exceeded limit). This is a genuinely different failure from "Failed Payment" above, and this guide's own state machine (Part 5.2) was specifically restructured to be able to represent it as a distinct path, not collapsed into one generic `FAILED`.
- **Business explanation:** proving *who you are* and the bank agreeing to *release money* are two separate questions, answered by two separate systems (the issuer's ACS for authentication, the issuer's core authorization system for the actual funds decision) — passing the first doesn't guarantee the second.
- **Technical flow:** `INITIATED → AUTHENTICATION_PENDING → AUTHORIZATION_PENDING → FAILED`. The transition into `AUTHORIZATION_PENDING` only happens *because* authentication succeeded — a payment that never even reaches this state failed at a different, earlier step (Part 5.3's matrix shows both paths explicitly).
- **API flow:** the client sees the same `POST /v1/payments` → status-polling pattern as any other payment (Part 18); nothing about the request shape differs. The distinguishing signal is entirely in the final `status` value and its accompanying decline reason.
- **State transitions:** see above — this is precisely why `AUTHENTICATION_PENDING` and `AUTHORIZATION_PENDING` need to be two states, not one.
- **Money movement:** none. Authentication alone never holds or moves funds — only a successful *authorization* would have (and even then, only as a hold, not a movement, until capture).
- **Ledger:** no entry — matches the "Failed Payment" rule that a failed payment produces no ledger record at all.
- **Webhook:** `payment.failed`, with a decline reason that a well-built system can distinguish from an authentication-stage failure (e.g., `authorization_declined` vs. `authentication_failed`) — collapsing both into one generic `payment_failed` reason code throws away information a merchant's own support team genuinely needs.
- **Customer sees:** "Your bank declined this payment" — not "please try verifying again," since re-attempting authentication won't fix a bank-side decline.
- **Merchant sees:** the same `payment.failed` webhook as any other decline, but ideally with the reason distinguishing "customer failed verification" (a customer-side problem) from "bank declined" (not something the merchant or customer can immediately fix by retrying the same card).
- **QA verifies:** a mocked issuer that approves authentication but declines authorization actually produces `AUTHENTICATION_PENDING → AUTHORIZATION_PENDING → FAILED`, not a state machine that jumps straight from `AUTHENTICATION_PENDING` to `FAILED` and silently loses the fact that authentication itself had succeeded.

### Authorization Succeeds but Is Never Captured
- **What/why:** A card payment reaches `AUTHORIZED` — the issuer approved it and held the funds — but the merchant never calls the capture endpoint (Part 18.3) at all, or calls it after the authorization's validity window has already closed. This is a genuinely different failure from either scenario above: authentication succeeded *and* authorization succeeded — the money was never declined by anyone. It just sat there, held, until time ran out.
- **Business explanation:** an authorization is a temporary hold, not a transfer — issuers only agree to keep it in place for a bounded window (commonly a matter of days, and set by the card network's own rules rather than the PAPG). If nobody captures it in time, the issuer releases the hold unilaterally, on its own schedule, whether or not the PAPG's own systems noticed.
- **Technical flow:** `AUTHORIZED → FAILED`, triggered not by a merchant action or a customer action but by a scheduled job noticing the authorization's expiry window has closed (Part 5.4 lists `AUTHORIZED` as "Held, not moved" for exactly this reason).
- **Money movement:** none, start to finish — this is precisely why it resolves to `FAILED` rather than needing a refund: a refund undoes money that moved (Part 3.3); here, none ever did.
- **Ledger:** no entry — matching the "no ledger entry for a non-money-moving outcome" pattern already established for `FAILED` and for the authentication-vs-authorization scenario above.
- **Webhook:** `payment.failed`, with a decline reason distinct from either an authentication failure or an issuer decline (e.g., `authorization_expired`) — a merchant's own operations team needs to be able to tell "the bank said no" apart from "we simply forgot to capture this in time," since only the second one is the merchant's own process failing, not the customer's bank.
- **Customer sees:** typically nothing new at all — from the customer's side, the hold on their card simply disappears when their bank releases it, often with no explicit notification. This is exactly why a merchant-side process that reliably captures on time matters: a customer who placed an order, saw it "authorized," and then watched the hold vanish with no shipment and no explanation has a legitimately confusing experience, even though no money was ever actually taken.
- **Merchant sees:** the same `payment.failed`-shaped webhook as any other terminal failure, but arriving on the PAPG's own schedule (when the expiry job runs), not in response to anything the merchant did — a merchant dashboard (Part 19.1) that doesn't clearly label this as "authorization expired, uncaptured" rather than a generic failure will generate confused support tickets asking why a payment that looked fine suddenly failed with no customer action involved.
- **QA verifies:** exactly Part 25.4's test case — an authorization is created, deliberately left uncaptured past its configured validity window, and the system auto-voids it to `FAILED` on its own, without needing any external trigger; the held funds are confirmed released on the issuer's side (in a real integration) or the mock issuer's equivalent signal (in a test double).

### Pending Payment
- **What/why:** The PAPG sent the request, but hasn't received a definitive answer yet — the bank is slow, or the network is congested.
- **System should:** Mark `PENDING`, **never assume success or failure**, and actively poll or wait for a delayed callback to resolve it.
- **Customer sees:** "Processing, please wait" — not stuck forever; a defined timeout should eventually resolve this one way or another.
- **QA verifies:** The system has an actual resolution mechanism (polling job, reconciliation-based cleanup) for pending transactions — not just a status that silently never updates.

### Timeout
- **What/why:** No response arrived within the expected time window at all.
- **System should:** Treat as `PENDING`, not `FAILED` — a timeout means "unknown," not "no."
- **QA verifies:** The system does **not** silently mark a timed-out payment as failed and let the merchant re-charge the customer, risking a double debit.

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>A timeout does not automatically mean the payment failed.</strong> It means the PAPG stopped waiting for an answer — the bank may still be processing it, and the money may still move seconds or minutes later. Marking a timeout as `FAILED` and letting the merchant charge the customer again, on the assumption "it definitely didn't work," is exactly how a genuine double-debit happens in production. Treat a timeout the same way you'd treat "I don't know yet," because that's what it actually is.</p>
</div>

### Customer Debited but Merchant Not Updated
- **What happened:** The bank successfully debited the customer, but the confirmation message back to the PAPG was lost (network drop, server crash, webhook delivery failure).
- **Why this is dangerous:** From the merchant's point of view, nothing happened — but the customer's money is genuinely gone.
- **System should:** Detect this via reconciliation (comparing the bank's settlement file against internal records) and auto-resolve it — either complete the order or trigger an automatic refund.
- **QA verifies:** Simulate exactly this by intentionally dropping a webhook in a test environment and confirming reconciliation catches and fixes it.

### Merchant Updated but Bank Response Delayed
- **What happened:** The PAPG's own systems marked success optimistically (rare, and usually a design flaw) or received an early, unconfirmed signal.
- **System should:** Never mark success without an authoritative bank/network confirmation. If this pattern exists in a design, it is a bug, not a feature.

### Duplicate Request
- **What happened:** The customer double-clicked "Pay," or the merchant's app retried a network call that actually succeeded the first time.
- **System should:** Recognize the duplicate using an **idempotency key** (explained fully in Part 9) and return the *original* result instead of processing a second charge.
- **QA verifies:** Sending the exact same payment request twice results in exactly one charge, not two.

### Duplicate Callback
- **What happened:** The bank/network sends the same success notification twice (common — most payment networks guarantee "at-least-once" delivery, not "exactly-once").
- **System should:** Recognize the duplicate by transaction ID and safely ignore the repeat — never apply the same ledger credit twice.

### Retry
- **What happened:** A previous attempt failed or timed out, and the system (or the customer) tries again.
- **System should:** Use the same idempotency key logic so retries are always safe.

### Reversal
- **What happened:** An authorized-but-not-yet-captured payment (common with cards) is cancelled before completion.
- **System should:** Release the customer's held funds back — no money should have permanently moved.

### Refund (Partial and Full)
- **What happened:** A *completed* payment is being returned, in full or in part.
- **System should:** Create a new, linked ledger entry (never delete or edit the original transaction — financial records must be immutable, covered in Part 21), send funds back via the original payment method, notify both parties.
- **QA verifies:** A partial refund cannot exceed the original amount; multiple partial refunds sum correctly; refunded amount is excluded from future settlement to the merchant.

### Settlement Failure
- **What happened:** The scheduled transfer of net funds to the merchant's bank account itself fails (wrong account details, bank system down).
- **System should:** Retry with alerting, never silently drop the merchant's payout, provide visibility into failed settlement batches.

### Reconciliation Mismatch
- **What happened:** Internal records and the bank's own records disagree on some transaction.
- **System should:** Flag it for investigation automatically rather than either ignoring it or blindly trusting one source over the other. Covered fully in Part 15.

---
