# PART 3 — PAPG Fundamentals: Payment Gateway vs. Payment Aggregator, and Everything Around Them

## 3.1 Payment Gateway (PG) vs. Payment Aggregator (PA)

| | **Payment Gateway (PG)** | **Payment Aggregator (PA)** |
|---|---|---|
| **What it is** | Pure technology / software layer | Licensed financial intermediary |
| **Does it touch money?** | No — it only routes encrypted data | Yes — it collects and holds customer funds |
| **Regulatory license?** | Historically no dedicated "PG license" in India, but still subject to RBI security directions | Yes — mandatory RBI authorization under the Payment and Settlement Systems Act, 2007 **[REGULATORY]** |
| **Net worth requirement** | Not applicable | Yes — a minimum net-worth threshold set by RBI (verify the current figure directly on rbi.org.in before quoting it, as thresholds and phase-in dates have changed over time) **[REGULATORY]** |
| **What it actually does** | Presents the checkout, encrypts card/UPI details, routes the request to the right bank/network, returns success/failure | Onboards merchants (including KYC/KYB checks), holds funds in a nodal/escrow account, settles net amounts to merchants |
| **Real-world example shape** | An SDK/API/checkout page your app calls | The company operating the nodal bank account your money briefly sits in |

> **The Golden Rule:** The exact moment software stops "just passing data through" and starts **receiving customer funds into an account it controls**, it has crossed from being a Payment Gateway into legally operating as a Payment Aggregator — and needs the license that comes with that. **[REGULATORY]**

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
2. **No interest for the PA** — the PA generally cannot earn interest on customer funds sitting in the nodal account for its own benefit.
3. **No operational spending** — the PA cannot pay its own salaries, rent, or cloud bills directly out of the nodal account. It is a pass-through trust account, not a business bank account.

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

---
