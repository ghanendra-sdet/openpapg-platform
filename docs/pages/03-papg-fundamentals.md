# PART 3 — PAPG Fundamentals: Payment Gateway vs. Payment Aggregator, and Everything Around Them

## 3.1 Payment Gateway (PG) vs. Payment Aggregator (PA)

| | **Payment Gateway (PG)** | **Payment Aggregator (PA)** |
|---|---|---|
| **What it is** | Pure technology / software layer | Licensed financial intermediary |
| **Does it touch money?** | No — it only routes encrypted data | Yes — it collects and holds customer funds |
| **Regulatory license?** | Historically no dedicated "PG license" in India, but still subject to RBI security directions | Yes — mandatory RBI authorization under the Payment and Settlement Systems Act, 2007 **[REGULATORY]** |
| **Net worth requirement** | Not applicable | Yes — ₹15 crore net-owned-funds at the time of applying for authorization, rising to ₹25 crore within two years of authorization, under the RBI (Regulation of Payment Aggregators) Directions, 2025 (effective 15 September 2025) **[REGULATORY — verify the current figure directly on rbi.org.in before quoting it in any real document, as thresholds and phase-in dates have changed over time]** |
| **What it actually does** | Presents the checkout, encrypts card/UPI details, routes the request to the right bank/network, returns success/failure | Onboards merchants (including KYC/KYB checks), holds funds in a nodal/escrow account, settles net amounts to merchants |
| **Real-world example shape** | An SDK/API/checkout page your app calls | The company operating the nodal bank account your money briefly sits in |

> **The Golden Rule:** The exact moment software stops "just passing data through" and starts **receiving customer funds into an account it controls**, it has crossed from being a Payment Gateway into legally operating as a Payment Aggregator — and needs the license that comes with that. **[REGULATORY]**

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>PG ≠ PA.</strong> They get used interchangeably in casual conversation, but one is a technology role (no license required beyond RBI's general security directions) and the other is a licensed financial intermediary that legally holds customer money. Calling a pure-technology PG a "PA" overstates what it's regulated to do; calling a licensed PA a "PG" understates the compliance obligations actually attached to it.</p>
</div>

In practice, most real companies (including our fictional "OpenPAPG") operate **both** roles together, which is exactly why the umbrella term "PAPG" exists.

## 3.2 The Nodal / Escrow Account

When a customer pays ₹1,000 to a merchant through OpenPAPG, that money does **not** land in the merchant's bank account instantly. Instead, it first lands in a special bank account called a **nodal account** (sometimes called an escrow account), held at a scheduled commercial bank.

```mermaid
flowchart TD
    Customer["Customer pays ₹1,000"] -->|UPI/Card/NetBanking| Nodal["Nodal / Escrow Account<br/>(ring-fenced trust account)"]
    Nodal -->|Next settlement cycle: ₹980 net| Merchant["Merchant's Own Bank Account"]
    Nodal -->|₹20 fee| PA_Revenue["PA's Own Revenue Account"]
```

**Why does this extra stop exist?**
1. The order might get cancelled within the return window.
2. Settlement across banks isn't always instant — NEFT batches, for example, run on a schedule.
3. Regulators want customer money protected from the PA's own business risk.

**The three legal invariants of a nodal account [REGULATORY — general principle; verify exact current RBI wording before citing as law in any real document]:**
1. **Bankruptcy ring-fencing** — if the PA company goes bankrupt, creditors cannot seize money sitting in the nodal account. It isn't the PA's money.
2. **Interest is restricted, not simply banned** — a PA cannot freely earn interest on the whole balance for its own benefit. The current rule only allows interest on the *core portion* of the escrow balance, defined as the average of the lowest daily balances in each of the preceding 26 fortnights — a formula specifically designed to recognize a genuinely stable minimum balance without letting a PA earn extra return by holding settlement float longer than necessary.
3. **No operational spending** — the PA cannot pay its own salaries, rent, or cloud bills directly out of the nodal account. It is a pass-through trust account, not a business bank account.

**Current governing framework, concretely [REGULATORY — verify current text directly at rbi.org.in before citing]:** the RBI (Regulation of Payment Aggregators) Directions, 2025 (effective 15 September 2025) is the single, consolidated rulebook now in force — it replaced the earlier 2020–21 PA-PG guidelines and the separate 2023 cross-border rules. It formally splits Payment Aggregators into three categories, which matters because a real PAPG's regulatory obligations differ by category:

| Category | Covers |
|---|---|
| **PA-O (Online)** | E-commerce / non-physical transactions — what this guide's "OpenPAPG" is modeled on |
| **PA-P (Physical)** | POS terminals and other physical card/QR acceptance devices |
| **PA-CB (Cross-Border)** | Aggregating inward/outward cross-border payments |

**The transition deadline has already passed — this is no longer a future date to plan around [REGULATORY — verify current enforcement status directly at rbi.org.in before citing]:** existing non-bank entities operating as PAs when the 2025 Directions took effect were required to *apply* for authorization by **31 December 2025**. Any entity that missed that application deadline was required to wind down its PA business entirely by **28 February 2026**. Both dates are now in the past as of this guide's most recent update — meaning, concretely, that any non-bank PA still operating in India today has either already secured RBI authorization (or has an application genuinely pending from before the cutoff) or is operating outside the framework. Banks themselves are exempt from this specific authorization requirement, since they're already licensed and supervised as banks — but they still must comply with the Directions' operational norms (escrow handling, grievance redressal, and the rest of this section) exactly as a non-bank PA would.

**How "net worth" is actually computed, not just the headline number [REGULATORY — verify current computation rules directly at rbi.org.in before citing]:** the ₹15 crore / ₹25 crore figures above aren't just a bank-balance check — the Directions specify *how* net worth must be calculated, under the Companies Act and applicable accounting standards, and the mechanics matter for anyone actually trying to qualify:
- **Compulsorily convertible preference shares (CCPS)** count toward net worth — a PA can raise capital this way and have it count.
- **Deferred tax assets (DTA) are explicitly excluded** from the calculation — a PA cannot inflate its qualifying net worth using an accounting asset that doesn't represent real, deployable capital.

This tightens what actually counts as "real" capital backing a PA's risk — a company with an impressive balance-sheet net worth on paper that leans heavily on deferred tax assets may still fall short of the regulatory figure once the DTA exclusion is applied.

On settlement timing specifically: there is no longer a single rigid "T+1 for everyone" rule written into the Directions — the exact cycle is now a commercially negotiated term between the PA and each merchant, provided the terms are fair and transparent. What *is* fixed is a floor: crediting merchant funds no later than **T+1 banking day** is a merchant's contractual right that a PA cannot negotiate away.

**Two more obligations that come with the PA authorization itself, beyond escrow and net worth [REGULATORY — verify current text directly at rbi.org.in before citing]:**
1. **A designated grievance/nodal officer.** A PA must appoint an officer responsible for customer and merchant grievance handling and regulatory queries, publish that officer's contact details, and maintain a defined escalation matrix — a support inbox with no formal ownership or escalation path doesn't satisfy this.
2. **Outsourcing risk management.** When a PA outsources technology or operational functions to a third-party vendor (cloud hosting, a KYC-verification vendor, a customer-support provider), RBI's outsourcing guidelines still apply — the PA remains accountable for that vendor's data security and service quality; "our vendor made the mistake" isn't a compliance defense. This matters architecturally too: any third-party service a PAPG integrates (Part 9) inherits this same accountability chain, so vendor selection is a compliance decision, not purely a technical one.

## 3.3 Core Vocabulary, Defined Four Ways Each

| Term | Simple | Technical | Real Example | Where Used |
|---|---|---|---|---|
| **Merchant** | The seller | An onboarded, KYC-verified entity with a unique merchant ID in the PAPG's database | "OpenPAPG Store #4821" | Every payment record |
| **Sub-merchant** | A smaller seller operating under a bigger platform's umbrella | An entity onboarded *through* a parent merchant/marketplace rather than directly | An individual seller inside a marketplace like an Amazon/Flipkart-style platform | Marketplace payment splitting |
| **PSP** | Any company offering payment services | Umbrella term covering PGs, PAs, or full-stack providers | A company offering both PG + PA services together | Industry conversation, less precise than "PG" or "PA" individually |
| **Payment Orchestration** | Choosing the *best* route for a payment automatically | Software logic that picks between multiple banks/processors based on success rate, cost, or latency | Routing a UPI payment to Bank A instead of Bank B because Bank A's success rate was higher in the last hour | Payment Gateway internals |
| **Payment Switch** | The traffic router | The system that receives a transaction request and forwards it to the correct destination bank/network | NPCI's UPI switch | Core payment infrastructure |
| **Settlement** | Handing over the final money | The process of moving net funds from the nodal account to the merchant's own account | ₹980 credited to merchant's HDFC account next day | Explained fully in Part 24 |
| **Reconciliation** | Double-checking the books match | Comparing internal transaction records against the bank's own records to confirm they agree | Matching 10,000 internal "success" records against the bank's settlement file | Explained fully in Part 15 |
| **Ledger** | The official money diary | An append-only, auditable record of every debit and credit | A double-entry table showing money in and money out for every transaction | Explained fully in Part 21 |
| **Refund** | Giving the money back | Returning some or all of a *successful* payment | Customer returns a shirt, gets ₹999 back | Explained fully in Part 6 |
| **Reversal** | Undoing an *unfinished* payment | Cancelling a payment that hadn't fully completed | Auth was approved but merchant cancelled the order before capture | Explained fully in Part 4 |
| **Chargeback** | The bank forcibly reverses a payment | A dispute process where the *issuer* forces money back to the customer, usually after a complaint | Customer claims "I never authorized this ₹5,000 charge," bank investigates and reverses it | Explained fully in Part 6 |
| **Dispute** | A disagreement about a payment | The formal process, evidence, and resolution flow around a contested transaction | Merchant and customer disagree about whether goods were delivered | Explained fully in Part 6 |

**Common mistakes beginners make with this vocabulary:**
- Calling a refund a "reversal" (or vice versa) — a refund undoes *completed* money movement; a reversal cancels something that never fully completed.
- Assuming "chargeback" and "refund" are the same — a refund is initiated by the merchant/PA; a chargeback is forced by the *customer's bank*, often against the merchant's wishes, and usually carries a penalty fee.
- Treating "Payment Gateway" and "Payment Aggregator" as interchangeable marketing terms — legally and architecturally, they are not (see 3.1).

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Refund ≠ Reversal.</strong> A refund undoes a <em>completed</em> payment — the money genuinely moved, and now some or all of it is moving back. A reversal cancels something that <em>never fully completed</em> in the first place, like voiding a card authorization before it was captured. They look similar to a customer ("I'm not being charged"), but they're structurally different events with different ledger treatment (Part 21) — a reversal that never moved money produces no ledger entry to undo; a refund always does.</p>
</div>

### Worked Example: A Sub-Merchant Split on a Marketplace [ILLUSTRATIVE]

Section 3.3's vocabulary table defines "sub-merchant" in one line. Here's what that actually does to one payment, end to end — this is the scenario every marketplace-style platform (not just a literal e-commerce marketplace; a food-delivery app splitting between the platform and the restaurant is the same shape) has to get right.

A customer buys a ₹2,000 jacket from "Aarav's Denim Co.," a small seller operating *through* a larger marketplace platform, "MartPay" — which itself is onboarded as OpenPAPG's direct merchant, with Aarav's Denim Co. onboarded underneath it as a sub-merchant.

```mermaid
flowchart TD
    Customer["Customer pays ₹2,000"] --> Nodal["Nodal / Escrow Account<br/>(Part 3.2)"]
    Nodal -->|"Marketplace commission: ₹200 (10%)"| MartPay["MartPay's Own Revenue<br/>(parent merchant)"]
    Nodal -->|"PA's own MDR: ₹40 (2%, illustrative)"| PA_Revenue["OpenPAPG's Revenue Account"]
    Nodal -->|"Remaining net: ₹1,760"| SubMerchant["Aarav's Denim Co.<br/>(sub-merchant)'s Bank Account"]
```

**Why this can't just be "settle ₹2,000 to MartPay and let MartPay pay Aarav separately":** that shape would mean MartPay is now itself acting as a payment intermediary for Aarav's money — the exact "who's actually holding customer funds, under what license" question Part 3.1's Golden Rule exists to force an answer to. A PAPG that supports marketplace splitting needs its ledger (Part 21) to record **three** separate ledger entries for this one payment — the marketplace commission, the PA's own MDR, and the sub-merchant's net payout — each tagged to a different account, not one lump "settled to MartPay" entry that leaves Aarav's actual entitlement to be worked out later outside the ledger.

**What this means for settlement (Part 24) specifically:** Aarav's Denim Co. needs its *own* settlement report showing ₹1,760 net for this order, independently of MartPay's own settlement report showing its ₹200 commission — two different parties, two different bank accounts, two different settlement records, from one customer payment. A design that can only settle to the parent merchant and not to individually identifiable sub-merchants isn't marketplace-capable yet, no matter how correct its non-marketplace payment flow is.

---
