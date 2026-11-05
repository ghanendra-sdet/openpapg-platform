# PART 21 — Database & Ledger Design

## 21.1 Why Financial Systems Need Careful Accounting

A normal app can often get away with directly updating a "balance" field. A financial system cannot — if a bug corrupts that single balance field, there's no way to reconstruct how it got that way. This is why real financial systems use a **ledger**: an append-only, permanent history of every individual movement, from which the current balance is always *derived*, never directly stored as the source of truth.

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>The transaction database is not the same thing as the financial ledger.</strong> The <code>payments</code> table (21.3 below) records the current <em>status</em> of each payment attempt — useful for "what's the state of this order right now." The <code>ledger_entries</code> table records every individual money movement, immutably, forever — useful for "prove exactly where every rupee went." A payment's status field can be corrected by a bug fix; a ledger entry, once written, never is (21.2's Immutable Records row) — a correction is always a new, offsetting entry. Treating a payment's <code>status</code> column as financial proof of anything is the mistake this distinction exists to prevent.</p>
</div>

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

**The same schema, as relationships [ILLUSTRATIVE — a deliberately minimal core; a production system adds `webhook_events`, `disputes`, `fees`, `risk_assessments`, and `audit_logs` following the exact same FK pattern shown here]:**

```mermaid
erDiagram
    MERCHANTS ||--o{ PAYMENTS : "receives"
    PAYMENTS ||--o{ PAYMENT_EVENTS : "has history"
    PAYMENTS ||--o{ LEDGER_ENTRIES : "generates"
    PAYMENTS ||--o{ REFUNDS : "may have"
    MERCHANTS ||--o{ SETTLEMENTS : "is paid via"

    MERCHANTS {
        uuid id PK
        string name
        string status
    }
    PAYMENTS {
        uuid id PK
        string order_id
        uuid merchant_id FK
        bigint amount_paise
        string status
        string idempotency_key UK
    }
    PAYMENT_EVENTS {
        uuid id PK
        uuid payment_id FK
        string from_status
        string to_status
        datetime occurred_at
    }
    LEDGER_ENTRIES {
        uuid id PK
        uuid payment_id FK
        string account
        string entry_type
        bigint amount_paise
    }
    REFUNDS {
        uuid id PK
        uuid payment_id FK
        bigint amount_paise
        string status
    }
    SETTLEMENTS {
        uuid id PK
        uuid merchant_id FK
        bigint net_amount_paise
        string status
    }
```

Every foreign key above points *up* toward `payments` or `merchants` — nothing in this schema allows editing `payments` or `merchants` retroactively based on a later `ledger_entries` or `payment_events` row; new facts add new rows, they never rewrite old ones. That one-directional, append-only shape is what makes the whole schema auditable.

## 21.4 Worked Example: One Payment and One Refund, as Actual Ledger Rows [ILLUSTRATIVE]

Section 21.2 defines debit/credit as "every financial event recorded as a matched pair." Here's what that actually looks like as real `ledger_entries` rows, for the same ₹1,000 payment (2% MDR, matching Part 3.2's nodal-account diagram) followed by a ₹300 partial refund.

**Event 1 — the original ₹1,000 payment lands in the nodal account:**

| id | payment_id | account | entry_type | amount_paise |
|---|---|---|---|---|
| e1 | pay_j4k5l6 | `nodal_account` | DEBIT | 100000 |
| e2 | pay_j4k5l6 | `merchant_payable` | CREDIT | 98000 |
| e3 | pay_j4k5l6 | `pa_revenue` | CREDIT | 2000 |

*Debits: 100000. Credits: 98000 + 2000 = 100000. Balanced.* The nodal account (an asset) increases by the full ₹1,000; that same ₹1,000 splits into what the PA now owes the merchant (a liability, `merchant_payable`) and what the PA earned as its own fee (`pa_revenue`).

**Event 2 — a ₹300 partial refund, netted against what's still owed to the merchant (not yet settled):**

| id | payment_id | account | entry_type | amount_paise |
|---|---|---|---|---|
| e4 | pay_j4k5l6 | `merchant_payable` | DEBIT | 30000 |
| e5 | pay_j4k5l6 | `nodal_account` | CREDIT | 30000 |

*Debits: 30000. Credits: 30000. Balanced.* `merchant_payable` shrinks by ₹300 — the refund reduces what the PA still owes the merchant, rather than being clawed back after the fact — and the nodal account's cash shrinks by the same ₹300 as it leaves to go back to the customer. **[DESIGN CHOICE]** — this example doesn't reverse any portion of the ₹20 fee for the partial refund; whether a partial refund should proportionally reverse the fee is a merchant-agreement decision (Part 16), not a universal accounting rule, and a real implementation needs to make that choice explicitly rather than by accident.

**Reading the final balances off all five rows — never stored directly, always derived (Part 21.2):**

| Account | All Debits | All Credits | Net Balance |
|---|---|---|---|
| `nodal_account` | 100000 | 30000 | 70000 (₹700 — still held, pending settlement) |
| `merchant_payable` | 30000 | 98000 | 68000 (₹680 — what the PA now owes this merchant) |
| `pa_revenue` | 0 | 2000 | 2000 (₹20 — unaffected by the refund, per the design choice above) |

**The check this whole example exists to demonstrate:** sum every debit across all five rows (100000 + 30000 = 130000) and sum every credit across the same five rows (98000 + 2000 + 30000 = 130000). They're equal — not approximately, exactly, because every amount here is an integer paise value (Part 1.6). This is Part 25.11's ledger invariant, `sum(all debit entries) == sum(all credit entries)`, shown holding across a realistic two-event sequence instead of asserted as an abstract rule.

---
