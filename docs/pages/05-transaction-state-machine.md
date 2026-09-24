# PART 5 — The Transaction State Machine

## 5.1 Why a Strict State Machine Matters

A payment isn't just "success or fail." It moves through a small number of well-defined states, and — critically — **only certain transitions between states are allowed.** A payment that's already `SUCCESS` should never be able to silently become `FAILED` later, for example, because that would mean money that was already delivered is now unaccounted for.

## 5.2 The Core States

```mermaid
stateDiagram-v2
    [*] --> CREATED: Merchant creates an Order
    CREATED --> INITIATED: Customer starts paying
    INITIATED --> AUTHORIZED: Card flow — bank approves, funds held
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
  <p class="diagram-caption">The same state machine, animated. <a href="../assets/images/payment_state_machine_fsm_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

## 5.3 The State Transition Matrix

| From \ To | CREATED | INITIATED | PROCESSING | AUTHORIZED | SUCCESS | FAILED | PENDING | REFUNDED |
|---|---|---|---|---|---|---|---|---|
| **CREATED** | — | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **INITIATED** | ❌ | — | ✅ | ✅ | ❌ | ❌ | ❌ | ❌ |
| **PROCESSING** | ❌ | ❌ | — | ❌ | ✅ | ✅ | ✅ | ❌ |
| **AUTHORIZED** | ❌ | ❌ | ❌ | — | ✅ | ✅ | ❌ | ❌ |
| **PENDING** | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | — | ❌ |
| **SUCCESS** | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ✅ |
| **FAILED** | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ |

Every ❌ in this table is a scenario your automated tests should explicitly try to force — and confirm the system correctly *rejects* it — because in a financial system, an "impossible" state transition being silently allowed is exactly how money gets lost or duplicated.

## 5.4 Idempotency, Race Conditions, and Concurrent Callbacks

**Idempotency** means: if the exact same request reaches the server more than once, the result is the same as if it had only happened once — no duplicate side effects.

**[TECHNICAL]** The standard way to implement this is an **idempotency key**: a unique value the client generates and sends with the request. The server stores "I've already processed this exact key" and, on a repeat, returns the original stored result instead of processing it again.

**Race conditions** happen when two things try to update the same transaction's state at almost the same instant — for example, a webhook saying "SUCCESS" arrives at the same moment a scheduled timeout job is about to mark the same transaction "FAILED." Without protection, both could partially apply, corrupting the state.

**[DESIGN CHOICE]** Common solutions: database-level row locking during a state transition, or a distributed lock (often built on Redis) that ensures only one process can update a given transaction's state at a time.

**Concurrent callbacks** — the same underlying problem, specifically when a payment network sends the "final" notification more than once (common, since most networks guarantee at-least-once delivery, not exactly-once). The fix is the same: check "have I already processed this transaction ID to a terminal state?" before applying any update.

---
