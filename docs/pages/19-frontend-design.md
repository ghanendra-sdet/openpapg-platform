# PART 19 — Frontend Product Design

## 19.1 Merchant Dashboard — Key Screens

| Screen | What the User Sees / Does |
|---|---|
| **Payment Dashboard** | An overview: today's volume, success rate, recent transactions at a glance. |
| **Transaction Details** | Drill into one transaction: full state history, amount, method, customer reference, any linked refunds/disputes. |
| **Refund Screen** | Select a transaction, choose full or partial refund, confirm — with the remaining refundable amount clearly shown. |
| **Settlement Screen** | See upcoming and past settlement batches, with a clear breakdown of gross amount, fees, and net payout. |
| **Reconciliation Screen** (internal/ops-facing, sometimes also merchant-facing at a summary level) | Flagged mismatches, their status, and resolution history. |
| **Reports** | Filterable, exportable transaction and settlement reports. |
| **API Credentials** | Generate/rotate API keys, view webhook secret. |
| **Webhook Configuration** | Set the endpoint URL, choose which events to receive, view delivery logs/retry status. |
| **User / RBAC Management** | Invite team members, assign roles (Part 7.3). |
| **Admin Console** (internal staff only) | Merchant management, manual intervention tools, system-wide monitoring — gated behind the strictest RBAC tier. |

## 19.2 A Representative UX Flow: Issuing a Refund

1. Merchant user navigates to Transaction Details for a specific successful payment.
2. Clicks "Refund." The UI shows the original amount and any already-refunded amount, computing the maximum refundable remainder.
3. User enters a refund amount (defaulting to the full remaining amount) and an optional reason.
4. UI calls `POST /v1/payments/{id}/refund` with an idempotency key.
5. On success, the transaction detail updates to show `PARTIALLY_REFUNDED` or `REFUNDED`, and a webhook fires to notify any integrated systems.
6. If the user without refund permission (Part 7.3) attempts this, the button is hidden in the UI **and** the backend independently rejects the API call with `403` — never rely on hiding a button as the only enforcement.

---
