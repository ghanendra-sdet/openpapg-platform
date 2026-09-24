# PART 26 — Complete PAPG Glossary

| Term | Simple Meaning | Technical Meaning | Example | Where Used |
|---|---|---|---|---|
| **Acquirer** | The bank on the merchant's side | The bank/institution that receives interbank credit and routes it toward the PA/merchant | ICICI Bank holding a PA's nodal account | Part 2, 3 |
| **Authorization** | The bank saying "yes, this can proceed" and holding the money | Approval and provisional fund-blocking step, distinct from capture | Card auth approved before capture | Part 4, 9.5 |
| **Backpressure** | Slowing down instead of collapsing | Deliberately rejecting/delaying new work when a system is overloaded | Rejecting new requests once a queue passes a threshold | Part 14 |
| **BBPS** | A standard way to pay any registered bill | Bharat Bill Payment System, operated by NPCI | Paying an electricity bill through any BBPS-enabled app | Part 2 |
| **Capture** | Actually taking the held money | The second step of a card transaction, moving funds after authorization | Merchant captures ₹999 after shipping the order | Part 4 |
| **Chargeback** | The bank forces your money back to the customer | A dispute-driven, issuer-initiated forced reversal | Customer disputes a charge with their bank, bank reverses it | Part 3, 7.12 |
| **Circuit Breaker** | Stop calling something that's clearly broken | A pattern that stops calls to a failing dependency after a failure threshold | Payment service stops calling a hung bank adapter | Part 13 |
| **Correlation ID** | A single ID to trace one request everywhere | A unique identifier attached to a request and propagated through every service it touches, for tracing | Following one payment's journey across five microservices in logs | Part 17-equivalent monitoring concept |
| **Debit / Credit** | Money out / money in | The two matched sides of every double-entry ledger record | ₹1,000 debited from nodal, ₹1,000 credited to merchant payable | Part 21 |
| **Dispute** | A formal disagreement about a transaction | The managed process around a contested payment | Merchant vs. customer disagreement over delivery | Part 3, 7.12 |
| **Escrow / Nodal Account** | A safe holding account for customer money | An RBI-regulated ring-fenced account a PA must use to hold customer funds before settlement | Customer's ₹1,000 sits here overnight before merchant payout | Part 3 |
| **Idempotency Key** | A "don't do this twice" tag | A unique client-generated value the server uses to detect and safely handle repeat requests | Prevents a double-click from creating two charges | Part 5, 9.3 |
| **Issuer** | The customer's own bank | The bank that issued the customer's card/account and authenticates/debits them | HDFC Bank debiting a customer's account | Part 2, 3 |
| **KYC / KYB** | Proving who you really are | Identity/business verification processes required before onboarding | Verifying a merchant's PAN and GST certificate | Part 7.2 |
| **Ledger** | The official financial diary | An immutable, append-only record of every debit/credit | Every payment, refund, and fee ever recorded | Part 21 |
| **MDR** | The fee a merchant pays per transaction | Merchant Discount Rate — the percentage fee charged by the PA | 2% fee on a ₹1,000 sale | Part 16 |
| **Nodal Account** | See Escrow Account | — | — | Part 3 |
| **NPCI** | India's payment-rail builder | National Payments Corporation of India — builds/operates UPI, IMPS, RuPay, and more | Runs the UPI switch | Part 2 |
| **PA (Payment Aggregator)** | The company holding your payment money briefly | A licensed entity collecting/holding/settling customer funds on behalf of merchants | The entity operating the nodal account | Part 3 |
| **PCI DSS** | Card-data security rulebook | Payment Card Industry Data Security Standard | Applies to any system storing/processing card numbers | Part 12 |
| **PG (Payment Gateway)** | The technology that routes your payment | A software layer that captures, encrypts, and routes payment requests, never holding funds | The checkout API/SDK | Part 3 |
| **PSP** | Umbrella term for a payment company | Any entity offering payment services — may be a PG, a PA, or both | "OpenPAPG is a PSP" | Part 2 |
| **RBI** | India's top financial regulator | Reserve Bank of India | Issues the PA license | Part 2 |
| **Reconciliation** | Double-checking the books agree | Comparing internal and bank-side records for mismatches | Nightly job comparing 50,000 transactions | Part 15 |
| **Refund** | Giving completed payment money back | Returning some/all of a successful transaction's funds | Customer returns a product | Part 4, 7.6 |
| **Reversal** | Cancelling an unfinished payment | Cancelling before funds fully move (e.g., voiding an authorization) | Order cancelled before card capture | Part 4, 7.6 |
| **RuPay** | India's own card network | NPCI-operated domestic card network, an alternative to Visa/Mastercard | A RuPay debit card | Part 2 |
| **Settlement** | Handing the final money to the merchant | Moving net funds from the nodal account to the merchant's real account | Next-day payout of ₹1,470 | Part 24 |
| **Sub-merchant** | A smaller seller under a bigger platform | An entity onboarded through a parent marketplace/platform | An individual shop inside a larger marketplace | Part 3 |
| **Tokenization** | Replacing sensitive data with a safe stand-in | Substituting a card number with a non-sensitive reference token | Card number never stored outside the vault | Part 12 |
| **TPS** | Transactions per second | The core payments throughput metric | "This system handles 500 TPS" | Part 14 |
| **UPI** | India's instant bank-to-bank payment system | Unified Payments Interface, run by NPCI | Paying `name@bank` directly | Part 2 |
| **Webhook** | An automatic "here's what happened" message to your server | A server-to-server, event-driven HTTP notification | `payment.success` sent to the merchant's backend | Part 4, 7.7 |

*(This glossary intentionally covers the terms actually used throughout this guide. Add to it as your own team's vocabulary grows — a living glossary is more useful than a frozen one.)*

---
