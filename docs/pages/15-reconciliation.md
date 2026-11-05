# PART 15 — Reconciliation

## 15.1 The Flow

```text
Internal Transaction Records
        ↓
Bank / PSP's Own Transaction Records
        ↓
Settlement File (from the bank/network)
        ↓
Matching Engine (compares both sides)
        ↓
   ┌────┴────┐
   ▼         ▼
Matched   Mismatch
              ↓
        Investigation
              ↓
         Resolution
```

<div class="diagram-block">
  <img src="../assets/images/settlement_and_3way_recon_animated.svg" alt="Animated three-way settlement and reconciliation diagram" loading="lazy">
  <p class="diagram-caption">The three-way match between internal records, the bank's file, and the actual settlement payout, animated. <a href="../assets/images/settlement_and_3way_recon_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

## 15.2 Reconciliation Types

| Type | Explanation |
|---|---|
| **Same-Day Reconciliation** | Comparing records for transactions completed that same day, where the rail supports near-real-time settlement data. |
| **T+1 Reconciliation** | Comparing against a settlement file the bank provides the next business day — common for card and NEFT-based flows. |
| **File-Based Reconciliation** | The bank periodically sends a batch file (CSV/fixed-width/etc.) that's parsed and compared. |
| **API-Based Reconciliation** | Querying the bank/network's API directly for transaction status, rather than waiting for a batch file. |

## 15.3 Mismatch Categories

| Mismatch Type | What It Means |
|---|---|
| **Transaction Mismatch** | A transaction exists on one side but not the other entirely. |
| **Amount Mismatch** | The same transaction ID shows a different amount on each side. |
| **Status Mismatch** | Internal records say `SUCCESS`, the bank's file says failed, or vice versa. |
| **Missing Transaction** | The bank shows a transaction the internal system has no record of at all — a serious flag, potentially indicating a lost webhook (Part 8, scenario 7). |
| **Duplicate Transaction** | The same transaction appears to have been recorded/settled more than once. |
| **Settlement Mismatch** | The amount actually paid out doesn't match what was expected based on internal calculations. |
| **Refund Mismatch** | Internal records show a refund as processed, but the bank's file shows the money never actually left (or vice versa) — easy to miss because it hides inside a transaction that otherwise "looks" reconciled on the original payment. |
| **Fee Mismatch** | The MDR/fee actually deducted by the bank/network doesn't match what the PAPG's own fee-calculation logic (Part 16) expected — usually the first sign of a stale or incorrectly configured merchant fee rate. |
| **GST Mismatch** | The tax amount charged on the PA's own fee doesn't match what was actually invoiced/remitted — a narrower, finance-specific case of a fee mismatch, but tracked separately since it has its own compliance and filing consequences distinct from the underlying MDR itself. |

Every mismatch category above should have an automated detection rule and a defined resolution owner (usually a Finance Operations role) — an unreconciled mismatch left unresolved is, in effect, unexplained money. Note that **Refund, Fee, and GST mismatches specifically require reconciling against the *settlement* file, not just the original transaction file** — a payment can reconcile perfectly at the transaction level while still hiding a mismatch in what was actually deducted or paid out downstream, which is exactly why these three are tracked as distinct categories rather than folded into "Settlement Mismatch" generically.

## 15.4 Worked Example: One Day's Reconciliation Batch, Row by Row [ILLUSTRATIVE]

Six transactions from one day's UPI settlement file, run through the matching engine from 15.1:

| Payment ID | Internal Record | Bank's Settlement File | Matching Engine's Verdict |
|---|---|---|---|
| `pay_a1` | `SUCCESS`, ₹1,000 | Present, ₹1,000 | **Matched** — closes automatically, no human review |
| `pay_b2` | `SUCCESS`, ₹2,500 | Present, ₹2,450 | **Amount Mismatch** — flagged; turns out to be a Fee Mismatch (15.3) once traced — the merchant's MDR tier was updated mid-cycle but the settlement file used the old rate |
| `pay_c3` | No internal record at all | Present, ₹750, marked debited | **Missing Transaction** — the highest-priority flag in this batch; this is Part 8 scenario 7 (a lost webhook) caught by exactly this process |
| `pay_d4` | `REFUNDED`, ₹0 net | Present as the *original* ₹1,200 charge, with no refund line | **Refund Mismatch** — the internal system believes the money went back to the customer; the bank's file shows no evidence it ever left the nodal account. This one gets escalated fastest, since it's the mismatch category most likely to mean a customer is still waiting on money that was never actually sent |
| `pay_e5` | `SUCCESS`, ₹500 | Present twice, ₹500 each | **Duplicate Transaction** — flagged for investigation into whether the bank's file itself double-counted, or whether the network genuinely settled it twice |
| `pay_f6` | `PENDING`, ₹3,200 | Present, ₹3,200, marked debited | **Status Mismatch** — the bank confirms it went through; the internal record never got the memo. Auto-resolves by transitioning to `SUCCESS` (Part 5.3's `PENDING → SUCCESS` is a legal transition) rather than needing a manual fix |

**What a well-designed reconciliation job does with these six rows, automatically:** `pay_a1` closes with zero human involvement. `pay_f6` self-heals — the mismatch *is* the missing information the system needed to correct itself, and the legal state transition means no judgment call is required. The other four route to a Finance Operations queue, each pre-labeled with its mismatch category (15.3) — because "amount mismatch," "missing transaction," "refund mismatch," and "duplicate transaction" each start from a different investigation, and a queue that just says "4 mismatches today" with no category forces a human to re-diagnose what the matching engine already knew.

---
