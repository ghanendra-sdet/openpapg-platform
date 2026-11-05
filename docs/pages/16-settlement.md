# PART 16 — Settlement

## 16.1 Core Concepts

| Concept | Explanation |
|---|---|
| **Settlement Cycle** | How often net funds are paid out to merchants — commonly T+1 (next business day) but can be configured differently by merchant risk tier. |
| **Gross Settlement** | Paying out the full transaction amount, with fees invoiced/collected separately. |
| **Net Settlement** | Paying out the transaction amount *minus* fees in a single payout — the more common model **[INDUSTRY]**. |
| **Merchant Discount Rate (MDR)** | The fee percentage the PA charges the merchant on each transaction — see Part 2.6 for what this rate actually is, per instrument, as of the UPI MDR Framework taking effect 15 October 2026. |
| **Rolling Reserve** | A percentage of each settlement withheld for a defined period (not paid out immediately, but not kept permanently either) as a buffer against future refunds, chargebacks, or disputes on that same merchant's transactions — released back to the merchant once the holdback period passes without a claim against it. |
| **Settlement Reports** | Statements showing merchants exactly what was settled and why (gross amount, fees deducted, refunds netted out). |
| **Settlement Failures** | Covered in Part 8, scenario 13. |

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Payment success ≠ settlement success.</strong> A `payment.success` webhook (Part 7.4) means the customer's money has been authorized and captured — it does not mean the merchant has been paid yet. Settlement is a separate, later, batch process (below) that can itself fail (Part 8, scenario 13) even after the underlying payment succeeded perfectly. A merchant dashboard that shows "success" for both events without distinguishing them hides a real operational question: has the money actually reached my bank account, or just been collected from the customer?</p>
</div>

```mermaid
flowchart LR
    A[Successful transactions<br/>in the settlement window] --> B[Aggregate by merchant]
    B --> C[Calculate MDR/fees<br/>Part 16.1]
    C --> D[Net out refunds<br/>processed in-window]
    D --> E[Apply any rolling reserve]
    E --> F[Net settlement amount]
    F --> G[Settlement file/instruction<br/>to the bank]
    G --> H[Merchant's bank account]
    F --> I[Settlement report<br/>Part 19.1]
```

## 16.2 A Simple Numerical Example [ILLUSTRATIVE]

A merchant processes three transactions in one settlement cycle:

| Transaction | Gross Amount | MDR (2%, illustrative rate) | Net |
|---|---|---|---|
| Order #1 | ₹1,000.00 | ₹20.00 | ₹980.00 |
| Order #2 | ₹500.00 | ₹10.00 | ₹490.00 |
| Order #3 (later fully refunded) | ₹250.00 | — (fee typically reversed with the refund) | ₹0.00 |
| **Total settled to merchant** | | | **₹1,470.00** |

This is a deliberately simplified illustration — a real settlement report also accounts for partial refunds, any applicable taxes on the fee itself, and rolling reserves held back for risk purposes, all covered conceptually elsewhere in this guide.

**A note on the 2% figure above, so it's never confused with Part 2.6's real number:** the 2% MDR in this table is a round, illustrative rate chosen to make the arithmetic easy to follow — it does not represent any real instrument's actual fee. Part 2.6 covers the real figures: RuPay debit and UPI P2P remain permanently at zero MDR; UPI P2M above ₹2,000 carries a real 0.4% MDR from 15 October 2026 onward; Visa/Mastercard typically run 0.4%–0.9% for debit and higher for credit. A fee-calculation module built by copying this table's illustrative 2% as a hardcoded constant would be wrong for every one of those real instruments — the whole point of Part 2.6's warning is that MDR is merchant- and instrument-configurable data, not a single number this guide (or any single line of application code) should ever fix in place.

## 16.3 Worked Example: A Rolling Reserve in Practice [ILLUSTRATIVE]

A newly onboarded merchant in a higher-risk category (say, a travel booking platform, where a customer dispute often surfaces weeks after the original payment, once a trip date has passed) is settled under a 10% rolling reserve held for 90 days.

```mermaid
flowchart LR
    Gross["Day 1: ₹100,000 gross sales"] --> Fee["Minus MDR"]
    Fee --> Reserve["Minus 10% rolling reserve:<br/>₹10,000 withheld"]
    Reserve --> Paid["Paid out now:<br/>remaining ~₹89,000 (after MDR)"]
    Reserve --> Held["₹10,000 held in reserve"]
    Held -->|"Day 91, no claims against it"| Released["Released to merchant's<br/>next settlement batch"]
    Held -->|"Chargeback filed on day 45"| Deducted["Chargeback amount deducted<br/>from the held reserve first"]
```

**Why this exists as a *separate* holdback rather than just settling less overall:** a rolling reserve isn't a permanent fee — it's a temporary buffer sized around how long a dispute realistically takes to surface for that merchant's specific business (Part 7.12's chargeback timeline: representment/pre-arbitration/arbitration can stretch well past a single settlement cycle). Settling 100% immediately and then trying to claw back money from a merchant after a chargeback lands weeks later is a much harder collections problem than simply not releasing that slice of money in the first place. The reserve percentage and holdback period are themselves risk-tier-driven, merchant-configurable values (Part 7.1's merchant settings) — a low-risk, established merchant with a clean dispute history typically carries a much smaller reserve, or none at all.

---
