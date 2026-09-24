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
