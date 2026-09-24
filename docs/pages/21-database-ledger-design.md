# PART 21 — Database & Ledger Design

## 21.1 Why Financial Systems Need Careful Accounting

A normal app can often get away with directly updating a "balance" field. A financial system cannot — if a bug corrupts that single balance field, there's no way to reconstruct how it got that way. This is why real financial systems use a **ledger**: an append-only, permanent history of every individual movement, from which the current balance is always *derived*, never directly stored as the source of truth.

## 21.2 Double-Entry Ledger Concepts

| Concept | Meaning |
|---|---|
| **Debit / Credit** | Every financial event is recorded as a matched pair — money leaving one account (debit) and arriving in another (credit) **[TECHNICAL/ACCOUNTING FUNDAMENTAL]**. |
| **Balance** | Always calculated by summing an account's credits minus its debits — never stored and directly edited. |
| **Transaction Journal** | The full, ordered history of every debit/credit pair ever recorded. |
| **Immutable Records** | Once written, a ledger entry is never edited or deleted — a correction is made by adding a *new*, offsetting entry, preserving a complete, honest history (directly relevant to the refund handling described in Part 4.3 and Part 7.6). |
| **Reconciliation** | Made dramatically easier by a proper ledger, since every movement has a clear, permanent record to compare against the bank's own records (Part 15). |

## 21.3 Example Generic Schema [ILLUSTRATIVE]

```text
merchants
├── id (PK)
├── name
├── status  (PENDING | ACTIVE | SUSPENDED | REJECTED)
├── created_at

payments
├── id (PK)
├── order_id
├── merchant_id (FK → merchants.id)
├── amount_paise (BIGINT — never a float)
├── currency
├── method
├── status  (per the state machine in Part 5)
├── created_at
├── updated_at

payment_events
├── id (PK)
├── payment_id (FK → payments.id)
├── from_status
├── to_status
├── occurred_at
├── source  (e.g., "bank_webhook", "internal_timeout_job")

ledger_entries
├── id (PK)
├── payment_id (FK → payments.id, nullable for non-payment entries like fee adjustments)
├── account       (e.g., "nodal_account", "merchant_payable", "pa_revenue")
├── entry_type    (DEBIT | CREDIT)
├── amount_paise
├── created_at
├── immutable — no UPDATE or DELETE permitted at the application layer

refunds
├── id (PK)
├── payment_id (FK → payments.id)
├── amount_paise
├── status
├── created_at

settlements
├── id (PK)
├── merchant_id (FK → merchants.id)
├── period_start
├── period_end
├── gross_amount_paise
├── fee_amount_paise
├── net_amount_paise
├── status
```

**Design notes:**
- `amount_paise` is an integer everywhere — no floating-point currency values, anywhere, ever (Part 1.6).
- `payment_events` is the audit trail for the state machine in Part 5 — every transition, not just the current status, is recorded.
- `ledger_entries` is intentionally append-only at the application level — this is what makes the ledger trustworthy for both reconciliation and regulatory audit.

---
