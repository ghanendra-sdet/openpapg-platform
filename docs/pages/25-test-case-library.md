# PART 25 — Complete Test Case Library

For each area, representative test cases with their **testing intent** explained — not just a checklist, but *why* each test matters.

## 25.1 Merchant Onboarding
- Valid PAN/GST → onboarding proceeds. *Intent: confirms the happy path works before testing edge cases.*
- Duplicate PAN across two merchant applications → rejected. *Intent: prevents the same legal entity being onboarded twice, which would corrupt settlement routing.*
- Merchant attempts to accept a payment before activation → blocked. *Intent: confirms the activation gate is actually enforced at the API level, not just hidden in the UI.*

## 25.2 Login & RBAC
- User without refund permission calls the refund API directly → `403`. *Intent: confirms authorization is enforced server-side, not just UI-side.*
- Session expires after the configured timeout → subsequent requests are rejected. *Intent: limits the window an abandoned, logged-in session could be misused.*

## 25.3 Payment Initiation (UPI example)
- Valid VPA + correct PIN → `SUCCESS`. *Intent: happy path.*
- Same idempotency key sent twice → one payment created, both responses identical. *Intent: the single most important test class in this whole guide — prevents double-charging.*
- Amount `0` or negative → rejected before any bank call is made. *Intent: confirms input validation happens before wasting a call to an external network.*
- Customer doesn't respond to the UPI collect request within the timeout window → transitions `PENDING` → `FAILED`, no money moved. *Intent: confirms the timeout path is handled explicitly, not left to hang indefinitely.*

## 25.4 Cards
- Valid card + correct OTP → `AUTHORIZED` then `SUCCESS` after capture. *Intent: confirms the two-step auth/capture flow works correctly end to end.*
- Authorization not captured within the allowed window → auto-voided. *Intent: confirms held customer funds aren't left indefinitely blocked.*

## 25.5 Net Banking
- Customer closes the browser mid-redirect, but the bank actually completed the debit → reconciliation later detects and resolves it. *Intent: this exact scenario is Part 8's scenario 7, and it's one of the most financially dangerous if untested.*

## 25.6 Refund
- Refund amount exceeds original transaction → rejected. *Intent: prevents accidentally paying out more than was ever collected.*
- Two partial refunds summing to the full amount → transaction correctly shows fully refunded. *Intent: confirms partial-refund accounting is precise, not approximate.*

## 25.7 Reversal
- Authorized-but-not-captured payment is cancelled → funds released, no ledger credit ever created. *Intent: confirms a reversal genuinely never became "money moved" in the first place.*

## 25.8 Webhook
- Merchant endpoint returns `500` → retried per the configured backoff schedule. *Intent: confirms transient merchant-side outages don't cause permanently lost notifications.*
- Same webhook delivered twice (simulating at-least-once delivery) → merchant-side dedup is possible via a stable event ID. *Intent: confirms the contract with merchants actually supports safe deduplication.*

## 25.9 Settlement
- Settlement batch net amount = sum of gross transaction amounts minus fees minus refunds in the period, exactly. *Intent: catches any silent miscalculation before real money moves to a merchant's real bank account.*
- A merchant under a configured rolling reserve (Part 16.3) has the reserve percentage withheld from every settlement batch, and the withheld amount is released automatically once its holdback period passes with no claim against it. *Intent: confirms the reserve is actually enforced per-batch, not just documented as a merchant agreement term nobody checks programmatically.*
- A chargeback filed against a merchant with funds currently held in rolling reserve deducts from the reserve first, before touching that merchant's next regular settlement payout. *Intent: confirms the reserve is functioning as the buffer it's meant to be, not sitting inert while chargebacks are deducted from unrelated future settlements instead.*

## 25.10 Reconciliation
- A transaction present in the bank's settlement file but missing internally → flagged as a mismatch requiring investigation, not silently ignored. *Intent: this is the actual safety net that catches every "lost webhook" scenario across the whole system.*

## 25.11 Ledger
- After any sequence of test scenarios, `sum(all debit entries) == sum(all credit entries)`. *Intent: the ledger's fundamental invariant — if this ever fails, something in the system is financially inconsistent.*

## 25.12 Reports
- A report filtered to a specific date range includes exactly the transactions in that range, no more, no fewer, across a timezone boundary. *Intent: catches the timezone-handling bug class described in Part 8, scenario 17.*

## 25.13 API (General Contract)
- Every documented error response actually matches the documented shape and HTTP status code. *Intent: confirms client integrations built against the docs won't break unexpectedly.*
- Paginate through a list endpoint (Part 18.5) while new rows are actively being inserted between requests → no row is skipped or duplicated across pages. *Intent: a test against a static, non-changing dataset would pass even with a broken offset-based implementation — this is the test that actually exercises the reason cursor-based pagination was chosen over the more familiar `page=N` style.*

## 25.14 Security
- Attempting SQL injection via a search/filter field → safely rejected/escaped, no query manipulation possible. *Intent: standard baseline security regression test.*
- A webhook signature is intentionally tampered with → the receiver-side verification (documented for merchants) would reject it — verify the signing mechanism itself produces a signature that changes if the payload changes at all.
- After a "save this card" flow completes (Part 12.1's tokenization worked example), query the full database for the raw 16-digit PAN → it is not found anywhere, in any table, in any form. *Intent: this is the single test that actually proves tokenization is implemented, rather than just documented as a design intention — a schema that has a `card_token` column but a developer who also logged the raw card number during debugging has not actually achieved the property this test checks for.*
- A merchant previously onboarded cleanly is newly matched by a scheduled sanctions/PEP re-screening run (Part 7.2, Part 8 scenario 23) → new payment initiation for that merchant is blocked immediately, without the system attempting to auto-reverse any of that merchant's already-settled historical transactions. *Intent: confirms AML monitoring is continuous, not a one-time onboarding gate, and that the system's automatic response stops at "block new activity" rather than overreaching into a compliance/legal decision it isn't authorized to make unilaterally.*

## 25.15 Performance
- Sustained load at the target TPS for at least the length of a realistic peak traffic window (not just a few seconds) → P99 latency and error rate stay within defined targets throughout. *Intent: short load-test bursts hide problems (like connection pool exhaustion) that only appear under sustained load.*

## 25.16 Failure Scenarios
- Every row of Part 8's table has a corresponding automated or documented manual test. *Intent: this table is, in effect, a checklist — treat it as one.*

---
