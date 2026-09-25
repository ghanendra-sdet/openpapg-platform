# PART 16 — Settlement

## 16.1 Core Concepts

| Concept | Explanation |
|---|---|
| **Settlement Cycle** | How often net funds are paid out to merchants — commonly T+1 (next business day) but can be configured differently by merchant risk tier. |
| **Gross Settlement** | Paying out the full transaction amount, with fees invoiced/collected separately. |
| **Net Settlement** | Paying out the transaction amount *minus* fees in a single payout — the more common model **[INDUSTRY]**. |
| **Merchant Discount Rate (MDR)** | The fee percentage the PA charges the merchant on each transaction. |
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

---
