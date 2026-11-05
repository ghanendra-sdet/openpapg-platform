# PART 5 — The Transaction State Machine

## 5.1 Why a Strict State Machine Matters

A payment isn't just "success or fail." It moves through a small number of well-defined states, and — critically — **only certain transitions between states are allowed.** A payment that's already `SUCCESS` should never be able to silently become `FAILED` later, for example, because that would mean money that was already delivered is now unaccounted for.

## 5.2 The Core States

**A note on scope before the diagram:** the base machine below covers UPI/Net Banking (`PROCESSING`) and the general card flow (`AUTHORIZED`) at the level of detail most of this guide operates at. Part 7.5 goes one level deeper specifically for cards and introduces `AUTHENTICATION_PENDING`/`AUTHORIZATION_PENDING` as the 3DS-aware version of what this diagram shows as a single `INITIATED → AUTHORIZED` step — this section now reflects that same split, so the two parts of this guide agree with each other rather than one promising detail the other doesn't show.

```mermaid
stateDiagram-v2
    [*] --> CREATED: Merchant creates an Order
    CREATED --> INITIATED: Customer starts paying
    INITIATED --> AUTHENTICATION_PENDING: Card flow — 3DS/AFA challenge sent (Part 7.5)
    AUTHENTICATION_PENDING --> AUTHORIZATION_PENDING: Authentication succeeds
    AUTHENTICATION_PENDING --> FAILED: Authentication fails, or customer abandons the challenge
    AUTHORIZATION_PENDING --> AUTHORIZED: Issuer approves, funds held
    AUTHORIZATION_PENDING --> FAILED: Issuer declines authorization
    INITIATED --> PROCESSING: UPI/Net Banking flow — request sent to bank
    PROCESSING --> SUCCESS: Bank confirms debit
    PROCESSING --> FAILED: Bank declines
    PROCESSING --> PENDING: No definitive answer yet
    AUTHORIZED --> SUCCESS: Merchant captures the held funds
    AUTHORIZED --> FAILED: Authorization expires or is voided
    PENDING --> SUCCESS: Delayed confirmation arrives
    PENDING --> FAILED: Delayed confirmation arrives, or timeout window expires
    SUCCESS --> REFUNDED: Refund issued
    SUCCESS --> PARTIALLY_REFUNDED: Partial refund issued
    SUCCESS --> DISPUTED: Chargeback raised
    FAILED --> [*]
    REFUNDED --> [*]
```

<div class="diagram-block">
  <img src="../assets/images/payment_state_machine_fsm_animated.svg" alt="Animated finite state machine diagram of payment status transitions" loading="lazy">
  <p class="diagram-caption">The same state machine, animated. (Predates the `AUTHENTICATION_PENDING`/`AUTHORIZATION_PENDING` split above — treat the Mermaid diagram as current.) <a href="../assets/images/payment_state_machine_fsm_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

**Why this split matters, concretely (this is the exact scenario Part 4.3 walks through end to end):** without these two states, a card payment that fails 3DS authentication and one that passes authentication but gets declined by the issuer look identical from the outside — both just become `FAILED`. That's the wrong customer experience (one is "your bank blocked this," the other is "you didn't complete the verification step") and the wrong QA signal (they're different bugs if they happen unexpectedly). Every ❌ in the matrix below is still a scenario your automated tests should explicitly try to force and confirm the system rejects.

## 5.3 The State Transition Matrix

| From \ To | CREATED | INITIATED | AUTH­ENTI­CATION_ PENDING | AUTH­ORI­ZATION_ PENDING | PROCESSING | AUTHORIZED | SUCCESS | FAILED | PENDING | REFUNDED |
|---|---|---|---|---|---|---|---|---|---|---|
| **CREATED** | — | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **INITIATED** | ❌ | — | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **AUTHENTICATION_PENDING** | ❌ | ❌ | — | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| **AUTHORIZATION_PENDING** | ❌ | ❌ | ❌ | — | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **PROCESSING** | ❌ | ❌ | ❌ | ❌ | — | ❌ | ✅ | ✅ | ✅ | ❌ |
| **AUTHORIZED** | ❌ | ❌ | ❌ | ❌ | ❌ | — | ✅ | ✅ | ❌ | ❌ |
| **PENDING** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | — | ❌ |
| **SUCCESS** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ✅ |
| **FAILED** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ |

Every ❌ in this table is a scenario your automated tests should explicitly try to force — and confirm the system correctly *rejects* it — because in a financial system, an "impossible" state transition being silently allowed is exactly how money gets lost or duplicated.

## 5.4 Every State, at a Glance

| State | Terminal? | Retryable? | Has Money Actually Moved? | Webhook Fires? |
|---|---|---|---|---|
| `CREATED` | No | — | No | No |
| `INITIATED` | No | Yes | No | No |
| `AUTHENTICATION_PENDING` | No | No — customer must complete or abandon the challenge in front of them | No | No |
| `AUTHORIZATION_PENDING` | No | No — waiting on the issuer's own response | No | No |
| `PROCESSING` | No | No — waiting on the bank/network's own response | No | No |
| `AUTHORIZED` | No | No | **Held, not moved** — the customer's funds are blocked but not yet captured | Yes — `payment.authorized` |
| `PENDING` | No | N/A — this state itself represents "we don't know yet," not something to retry | Unknown until resolved — this is exactly why it can't be treated as either success or failure | No (until resolved) |
| `SUCCESS` | Yes (for the payment itself — refunds branch off it) | No | **Yes** | Yes — `payment.success` |
| `FAILED` | Yes | Yes — a *new* payment attempt, not a retry of this one | No | Yes — `payment.failed` |
| `REFUNDED` | Yes | No | Yes — money moved back out | Yes — `payment.refunded` |
| `PARTIALLY_REFUNDED` | No — more refunds can still follow | No | Yes — partially | Yes — `payment.refunded` |
| `DISPUTED` | No — resolves to `WON`/`LOST` per Part 7.12 | No | Already moved; now contested | Yes — `payment.disputed` |

## 5.5 Idempotency, Race Conditions, and Concurrent Callbacks

**Idempotency** means: if the exact same request reaches the server more than once, the result is the same as if it had only happened once — no duplicate side effects.

**[TECHNICAL]** The standard way to implement this is an **idempotency key**: a unique value the client generates and sends with the request. The server stores "I've already processed this exact key" and, on a repeat, returns the original stored result instead of processing it again.

**The exact scenario this exists to prevent, shown end to end:**

```mermaid
sequenceDiagram
    actor Client
    participant API as Payment API
    participant DB as Database

    Client->>API: POST /payments (Idempotency-Key: abc123)
    API->>DB: Create payment record
    DB-->>API: Created
    API-->>Client: 201 Created (but the response is lost in transit)
    Note over Client,API: Network drops. Client never receives the response<br/>and has no idea whether the payment actually happened.
    Client->>API: POST /payments (same Idempotency-Key: abc123) — retry
    API->>DB: Look up key "abc123" first, before creating anything
    DB-->>API: Already processed — here's the original result
    API-->>Client: 201 Created (the SAME payment, not a new one)
```

The client did the only safe thing it could do — retry, since it genuinely couldn't tell whether the first attempt succeeded. The server did the only safe thing *it* could do — check the idempotency key **before** touching the database again, not after. Get that ordering backwards (create first, check for duplicates as an afterthought) and the exact race this diagram exists to prevent becomes possible again under load, even though the code "has idempotency" in some form.

**Race conditions** happen when two things try to update the same transaction's state at almost the same instant — for example, a webhook saying "SUCCESS" arrives at the same moment a scheduled timeout job is about to mark the same transaction "FAILED." Without protection, both could partially apply, corrupting the state.

**[DESIGN CHOICE]** Common solutions: database-level row locking during a state transition, or a distributed lock (often built on Redis) that ensures only one process can update a given transaction's state at a time.

**Concurrent callbacks** — the same underlying problem, specifically when a payment network sends the "final" notification more than once (common, since most networks guarantee at-least-once delivery, not exactly-once). The fix is the same: check "have I already processed this transaction ID to a terminal state?" before applying any update.

## 5.6 A Worked Trace: Two Protections, Two Different Jobs, One Payment

Sections 5.3 and 5.5 introduced the state matrix and idempotency separately. Here's both mechanisms firing on the *same* real-feeling payment, back to back, to show they're catching two genuinely different failure modes — not two overlapping copies of the same protection.

`pay_k5m8p2`, ₹1,299, UPI. The customer's screen doesn't visibly respond after their first tap, so they tap "Pay" again two seconds later. Separately, NPCI's own at-least-once delivery guarantee (Part 9.6) means the eventual success callback reaches OpenPAPG twice.

```mermaid
sequenceDiagram
    actor Customer
    participant Client as Merchant Checkout
    participant API as Payment API
    participant NPCI

    Customer->>Client: Taps "Pay ₹1,299"
    Client->>API: POST /payments (Idempotency-Key: ik_9f2a)
    API->>API: Create pay_k5m8p2: CREATED → INITIATED → PROCESSING
    API-->>Client: 201 Created (screen doesn't visibly update in time)
    Customer->>Client: Taps "Pay" again, 2s later
    Client->>API: POST /payments (same Idempotency-Key: ik_9f2a)
    API->>API: Key already seen — return existing pay_k5m8p2, PROCESSING
    Note over API: Protection #1 (Part 5.5): duplicate CLIENT REQUEST<br/>caught before a second payment record could exist.
    NPCI->>API: Webhook: pay_k5m8p2 SUCCESS
    API->>API: PROCESSING → SUCCESS is legal (Part 5.3) — apply it, write ledger, notify merchant
    NPCI->>API: Same webhook again (at-least-once delivery)
    API->>API: pay_k5m8p2 already SUCCESS — SUCCESS has no transition back to itself
    Note over API: Protection #2 (Part 5.3): duplicate NETWORK CALLBACK<br/>caught because the matrix has no legal SUCCESS → SUCCESS path.
```

Notice these two protections intervene at two different moments, against two different threats: the idempotency key stops a second *payment record* from ever being created, before the state machine even gets involved a second time. The transition matrix stops a second *state change* from being applied to a record that already reached a terminal state, regardless of how the duplicate arrived. Removing either one reopens a different hole — skip the idempotency check and the customer's second tap becomes a second, real ₹1,299 charge; skip the matrix check (or allow `SUCCESS → SUCCESS` as a silent no-op that still re-runs side effects) and the duplicate NPCI callback risks a second ledger credit and a second merchant webhook for money that only actually moved once.

---
