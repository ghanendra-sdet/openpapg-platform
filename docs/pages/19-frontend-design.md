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

## 19.3 Designing for Every State a Transaction Can Actually Be In

Section 19.1's Payment Dashboard can't just render "success" and "failure" — Part 5.4 defines eleven distinct states, and Part 4.3 walks through what each one means for the people looking at it. A dashboard that collapses several of these into one generic badge is hiding information the merchant genuinely needs:

| Backend State (Part 5.2) | What the UI Should Actually Show | Why a Generic "Pending" Badge Isn't Enough |
|---|---|---|
| `AUTHENTICATION_PENDING` | "Waiting for customer to complete verification" | A merchant seeing this can correctly conclude the customer is still mid-checkout — not that anything is stuck on the merchant's side |
| `AUTHORIZATION_PENDING` | "Verified — awaiting bank approval" | Distinguishes "the customer did their part" from "we're now waiting on the bank," which are different things to be worried about (or not) |
| `AUTHORIZED` (not yet captured) | "Funds held — action needed" with a visible countdown or expiry date | This is the one state where the *merchant's own inaction* (forgetting to capture, Part 4.3) is the actual risk — a generic "pending" badge hides that this one requires a merchant action, not just waiting |
| `PENDING` (post-`PROCESSING`) | "Processing — resolving automatically" | Reassures without overpromising a specific time, since this state's own resolution time is genuinely unknown (Part 5.4) |
| `DISPUTED` | "Disputed — evidence needed by [date]" | A merchant who doesn't see an explicit deadline here is the merchant who misses Part 7.12's representment window by accident, not by choice |

**The design principle underneath this table:** every distinct backend state exists because it means something *actionable* is different about it (Part 5's whole justification for a strict state machine over a loose "success/fail" flag). A frontend that flattens several of them back into one badge has quietly undone the precision the backend was built to preserve — the same mistake, in the UI layer, that Part 4.3 warns against making in the backend itself.

## 19.4 Accessibility, Concretely — Not a Checkbox, a Real Failure Mode

A payment UI that only "looks right" to someone with typical vision and full mouse/trackpad control excludes real customers and merchant staff, and for a few specific patterns common in payment dashboards, the failure isn't cosmetic — it can mean someone genuinely can't tell whether their money moved.

- **Never let color alone carry a status.** A `SUCCESS` badge that's "just green" and a `FAILED` badge that's "just red" are indistinguishable to a color-blind user (a meaningfully common condition, not an edge case) — every status indicator needs a text label or icon shape that doesn't depend on color perception, exactly the same lesson the "Common Misconception" callouts throughout this guide keep applying to *code* (never rely on one signal alone) applied here to *UI*.
- **Icon-only buttons need a screen-reader label, not just a tooltip.** A refund button that's just an icon, or a copy-to-clipboard icon next to an API key, needs an `aria-label` (or equivalent) describing what it does — a sighted user infers it from the icon; a screen-reader user gets nothing at all without an explicit label.
- **Status text needs sufficient contrast against its background, in both light and dark mode.** A muted gray "processing" label that's easy to read on a white background can become nearly invisible against a dark theme's background if the same color value is reused without re-checking contrast — precisely the class of bug this guide's own docsify site had to be fixed for. WCAG's AA standard (a 4.5:1 contrast ratio for normal-sized text) is a reasonable baseline to actually test against, not just eyeball.
- **Keyboard navigation must reach every actionable element**, including the refund confirmation dialog (19.2) — a merchant support agent working through a keyboard-only workflow (common with screen-reader users, but not exclusively) needs to be able to tab to "Confirm Refund" and activate it without a mouse.

---
