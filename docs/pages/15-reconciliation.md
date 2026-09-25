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

---
