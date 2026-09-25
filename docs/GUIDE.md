# The Complete PAPG Guide — From Zero to Building Your Own Payment Aggregator / Payment Gateway

**Audience:** Non-technical beginners, QA/SDETs, junior-to-senior developers, architects, and product people — all in one document.
**Scope:** Everything needed to understand the Indian payment ecosystem, design a Payment Aggregator / Payment Gateway (PAPG) platform, choose a technology stack, build it, test it, secure it, deploy it, and scale it.
**Product name used throughout:** **OpenPAPG** — a generic, fictional PAPG product name used purely for illustration. It is not a real company, and every example, number, and architecture in this guide is generic/illustrative unless explicitly cited to an official source.

---

## How to Use This Guide

This is one long document instead of many small ones, on purpose — so you never have to jump between files to follow a single idea from "what is this concept" to "how do I build and test it."

You do **not** need to read it top to bottom in one sitting. Read Part 1 and Part 2 first no matter who you are — everything after depends on them. After that:

| If you are... | Read these parts, in this order |
|---|---|
| A complete beginner, no tech background | 1 → 6, then the Glossary (**26**) whenever you hit an unfamiliar word |
| A QA / SDET | 1 → 6, then **11** (QA/SDET Strategy) → **25** (Test Case Library) → **8** (Failure Scenarios) → **13** (Reliability & Observability) |
| A junior/mid developer who wants to build this | 1 → 14 in order (covers fundamentals through performance, including the **9** Tech Stack blueprint), then **18** (API Design) → **21** (Database & Ledger) → **20** (Development Roadmap) |
| An architect / engineering lead | Skim 1 → 8, then **9 → 17** (Tech Stack through ISO 20022) and **24** (Sample Architecture) |
| A product/business person | 1 → 8, then **16** (Settlement math) → **22** (Team Structure) — skip the deep tech parts |
| Someone who wants to actually launch a PAPG startup | Read everything, but pay special attention to **29** (Project-Building Track), **30** (Regulatory Traceability Matrix), and the repeated **"Prototype vs. Production"** warnings throughout |

Every technical term is explained in plain language the first time it's used. If you forget one later, **Part 26 (Glossary)** has every term defined four ways: simple meaning, technical meaning, a real example, and where it's used in this guide.

Every fact in this guide is labeled so you know how much to trust it:

| Label | Meaning |
|---|---|
| **[REGULATORY]** | A real rule from RBI, NPCI, or another official body — cited with a source. Verify against the live source before treating it as current, since regulations change. **Part 30** collects every regulatory claim in the guide into one traceability matrix. |
| **[INDUSTRY]** | Standard practice across the payments industry generally — not a specific law, but how things are commonly done. |
| **[TECHNICAL]** | A software engineering fact or standard (how TCP works, what ACID means) — not payments-specific. |
| **[ILLUSTRATIVE]** | A made-up but realistic example — a name, an amount, a fake API response — used to make a concept concrete. Never treat these as real numbers, real endpoints, or real regulatory limits. |
| **[DESIGN CHOICE]** | One reasonable way to build something, not the only way. Alternatives are usually discussed nearby. |

---

# PART 1 — What Is Money Movement? (Starting From Absolute Zero)

Forget servers, apps, and the internet for a moment. Before any of that existed, people still needed to pay each other. Understanding *that* first makes everything else in this guide make sense.

## 1.1 The Oldest Payment: Physical Cash

You buy a ₹15 cup of tea from a roadside stall. You hand over a ₹20 note. The vendor hands back a ₹5 coin. Done — instantly, with no computer involved.

What actually happened? A physical object (backed by the Reserve Bank of India, which is the only entity legally allowed to print Indian currency) changed hands. That's it. No "payment gateway," no "settlement," no "reconciliation." Cash *is* the settled asset the instant it changes hands.

## 1.2 The Digital Version of the Same Idea

Now imagine the same tea stall has a QR code. You scan it with Google Pay, type `15`, enter your UPI PIN, and 1.5 seconds later your phone shows a green checkmark and the vendor's little payment device beeps: *"₹15 received."*

No physical rupee moved. Instead:
- A number went **down** in your bank's database (your account balance).
- A number went **up** in the vendor's bank's database (their account balance).

> **Simple Definition:** A digital payment is not the transport of money. It is a **secure, verified instruction between computer systems** that tells one bank to reduce a number in one account and tells another bank to increase a number in a different account, by the same amount, and to prove that both things actually happened.

This is the single most important idea in this entire guide. Every other concept — Payment Gateway, Payment Aggregator, settlement, reconciliation, ledger — exists to make that "reduce here, increase there, and prove it" instruction happen **correctly, safely, and provably**, millions of times a day, between banks that don't automatically trust each other.

## 1.3 Why Can't Your Phone Just Talk Directly to the Shop's Bank?

If digital payment is "just" changing two numbers in two databases, why do we need all this infrastructure — Payment Gateways, Aggregators, switches, regulators? Why can't an app just send a message straight to a bank saying "move ₹1,000 from Rahul to this shop"?

Four problems block that shortcut, and the entire payments industry exists to solve them:

1. **Trust and Authentication.** If any app could tell a bank "move money from Rahul's account," what stops a malicious app from doing that without Rahul's permission? Someone independent has to verify that the *real* account owner authorized this specific payment.
2. **Nobody Can Integrate With Every Bank.** India has 12 public sector banks, 21+ private banks, dozens of small finance banks, payment banks, and regional rural banks **[INDUSTRY — illustrative counts, verify current numbers against RBI's published bank list]**. Each historically ran its own internal computer system (called a **Core Banking System**, or CBS). A single shop — or a single app — cannot realistically build a direct, custom integration with every one of those banks.
3. **What If the Connection Drops?** If your phone loses signal exactly between "money left your account" and "shop's app confirms it received it," did the payment happen or not? If you tap "Pay" twice because the first tap seemed to do nothing, did you just pay twice? Someone has to guarantee the answer is always knowable and never "maybe."
4. **Who Protects the Money in the Middle?** If an online shop collects your ₹5,000 payment for a laptop and then goes bankrupt before shipping it, whose money was that sitting in their bank account? Should a random business technically owning a bank account be allowed to spend customer payments on its own operating costs before delivering the product?

The entire structure of Payment Gateways, Payment Aggregators, banks, and regulators described in this guide is the answer to these four problems — built up gradually, layer by layer, by the finance industry and financial regulators over decades.

## 1.4 The Basic Chain: How Money Actually Flows

At the highest possible level, ignoring all technical detail, every digital payment follows this shape:

```text
Customer  →  Merchant  →  Bank(s)  →  Payment Network  →  Payment Processor  →  Settlement
```

In plain English:
1. **Customer** decides to pay.
2. **Merchant** (the business) receives the payment request.
3. **Bank(s)** — the customer's bank and the merchant's bank — are where the actual money numbers live.
4. **Payment Network** — the "postal service" that carries the payment instruction between banks that don't talk to each other directly (examples: NPCI for UPI in India, Visa/Mastercard for cards worldwide).
5. **Payment Processor** — the technology system that actually executes and tracks the transaction end-to-end.
6. **Settlement** — the point where the money that was "promised" during the transaction actually, finally, lands in the merchant's real bank account, usable and spendable.

Every part of this guide is really just zooming into different pieces of this one chain in more and more detail.

## 1.5 The New Words You'll Need (Defined Before We Use Them Heavily)

| Term | Plain-English Meaning |
|---|---|
| **Bank** | An institution licensed to hold money on your behalf and move it on your instruction. |
| **Customer / Payer** | The person spending money. |
| **Merchant** | The business receiving money for goods or services. |
| **Payment Gateway (PG)** | The *technology* that securely captures your payment details and routes them to the right place. Explained fully in Part 3. |
| **Payment Aggregator (PA)** | The *licensed financial entity* that actually collects and holds customer money on behalf of many merchants, before passing it on. Explained fully in Part 3. |
| **PSP (Payment Service Provider)** | A broad umbrella term for any company offering payment services to merchants — can include PGs, PAs, or both. |
| **Acquirer** | The bank on the merchant's side of the transaction. |
| **Issuer** | The bank on the customer's side — the one that "issued" the customer's card, UPI-linked account, etc. |
| **NPCI** | National Payments Corporation of India — the organization that runs UPI, IMPS, and several other Indian payment rails. Explained fully in Part 2. |
| **UPI** | Unified Payments Interface — India's real-time bank-to-bank payment system. Explained fully in Part 2. |
| **Card Network** | Visa, Mastercard, RuPay, etc. — the infrastructure that routes card payments between banks. |
| **RBI** | Reserve Bank of India — India's central bank and the top financial regulator. |
| **Payment Processor** | The technology system (often *is* the PG/PA) that executes and tracks a transaction from start to finish. |

---

# PART 2 — The Indian Payment Ecosystem

This part is India-specific on purpose, because a PAPG platform built for India must work inside India's specific regulatory and infrastructure reality — it cannot just copy a US or European payments model.

## 2.1 The Two Top-Level Authorities

| Entity | What It Actually Is | What It Does |
|---|---|---|
| **RBI (Reserve Bank of India)** | India's central bank, and the primary regulator of all payment systems in the country. | Sets rules for who is *allowed* to move money, issues licenses (including the Payment Aggregator license), sets security/compliance standards, and can penalize or shut down non-compliant entities. **[REGULATORY]** |
| **NPCI (National Payments Corporation of India)** | A not-for-profit organization set up under RBI/IBA (Indian Banks' Association) guidance. | Actually *builds and runs* several of India's core payment rails — UPI, IMPS, RuPay, and more. **[REGULATORY — verify current scope at npci.org.in]** |

**The key distinction:** RBI makes the rules. NPCI builds and runs some (not all) of the actual pipes the money flows through. Visa and Mastercard are examples of pipes NPCI does *not* run — those are international card networks operating under RBI's rules but built by separate companies.

## 2.2 The Payment Rails (the "Pipes")

| Rail | Full Name | What It's For | Speed | Who Runs It |
|---|---|---|---|---|
| **UPI** | Unified Payments Interface | Real-time payments using a "Virtual Payment Address" (like `name@bank`) instead of sharing account numbers | Seconds | NPCI **[REGULATORY]** |
| **IMPS** | Immediate Payment Service | Real-time bank-account-to-bank-account transfer using account number + IFSC code | Seconds | NPCI **[REGULATORY]** |
| **NEFT** | National Electronic Funds Transfer | Bank transfer, processed in batches | Minutes to a couple of hours, batch-based | RBI **[REGULATORY]** |
| **RTGS** | Real Time Gross Settlement | High-value bank transfers, settled individually and immediately | Real-time (for large amounts, typically above a published minimum) | RBI **[REGULATORY]** |
| **Cards (Debit/Credit)** | — | Card-based payments | Seconds (authorization), 1–2 days (full settlement) | Card networks: RuPay (NPCI **[REGULATORY]**), Visa, Mastercard (private global companies) |
| **Net Banking** | — | Paying by logging directly into your bank's own website/app | Seconds to minutes | Each individual bank |
| **Wallets** | — | Prepaid balance held with a licensed wallet provider (Paytm Wallet, Amazon Pay, etc.) | Instant | Each wallet provider, under RBI's Prepaid Payment Instrument (PPI) rules **[REGULATORY]** |
| **BBPS** | Bharat Bill Payment System | Standardized bill payments (electricity, water, etc.) across billers | Varies by biller | NPCI **[REGULATORY]** |

> **Do not assume every rail behaves the same way.** UPI and IMPS are "push" real-time transfers. Cards are a two-step "authorize, then capture" process (explained in Part 4). NEFT is batch-based, meaning your money doesn't move the instant you click "send" — it moves in the next scheduled batch. A PAPG platform has to model each rail's actual behavior correctly, not assume one universal payment shape.

## 2.3 Who Does What — The Full Responsibility Matrix

| Entity | Role | Regulatory or Technical? |
|---|---|---|
| **Customer** | Initiates the payment, authenticates (PIN/OTP/biometric) | — |
| **Merchant** | Sells the goods/service, creates the order, receives the settled funds | — |
| **Payment Gateway (PG)** | Technical layer: captures, encrypts, and routes the payment request | **Technical** — historically no dedicated PG-only license in India, though it still must follow RBI's security/data-handling directions |
| **Payment Aggregator (PA)** | Licensed entity: collects funds from customers on behalf of many merchants, holds them safely, settles them onward | **Regulatory** — requires RBI authorization under the Payment and Settlement Systems Act, 2007 **[REGULATORY]** |
| **Issuer** | The customer's bank — verifies the customer, debits their account | **Regulatory** — a licensed bank |
| **Acquirer** | The bank connected to the merchant/PA side — receives funds from the network | **Regulatory** — a licensed bank |
| **NPCI** | Builds/operates specific payment rails (UPI, IMPS, RuPay) | **Regulatory infrastructure operator** |
| **RBI** | Sets the rules everyone above must follow | **Regulator** |

The single most important distinction in this whole table: **PG is a technical role. PA is a regulatory, licensed role.** Confusing the two is the single most common mistake newcomers to this domain make — and it's exactly what Part 3 exists to permanently fix.

<div class="diagram-block">
  <img src="assets/images/fintech_7_participants_ecosystem_animated.svg" alt="Animated diagram of the payment ecosystem participants - customer, merchant, PG, PA, network, issuer, acquirer" loading="lazy">
  <p class="diagram-caption">The participants from the table above, shown as one connected flow.</p>
</div>

## 2.4 The Hidden Layer Inside UPI: PSP Banks, TPAPs, and TSPs

The responsibility table above is enough to build a mental model, but UPI specifically has one more layer that trips up almost every newcomer to this domain, because two very different kinds of company both look like "the UPI app" from a customer's point of view.

**The problem:** when a customer pays using Google Pay or PhonePe, is Google or PhonePe a bank? No — neither of them is a licensed bank. So how are they allowed to move money at all?

| Term | What It Actually Is | Real Example |
|---|---|---|
| **PSP Bank** (Payment Service Provider Bank) | A licensed bank that has its own direct technical connection to NPCI's UPI switch, and is authorized to issue Virtual Payment Addresses (VPAs). | A bank acting as the UPI handle-issuing partner behind a consumer app |
| **TPAP** (Third-Party Application Provider) | A company that builds the *app* customers actually use, but does **not** have its own direct NPCI connection — it operates on top of a PSP Bank's license and technical connection instead. | Google Pay, PhonePe, and similar UPI apps all operate as TPAPs, each partnered with one or more PSP Banks behind the scenes **[INDUSTRY — verify current partner banks directly with NPCI's published TPAP list, as these partnerships change]** |

**[REGULATORY]** NPCI requires any app offering UPI to either be a bank with its own direct connection, or a TPAP formally onboarded through a partner PSP Bank under NPCI's own TPAP guidelines — a company cannot simply "add UPI" to an app without going through one of these two paths.

**The UPI ecosystem, who connects to whom [ILLUSTRATIVE — structural relationships only, not a specific transaction's message flow, which Part 2.5's sequence diagram already covers]:**

```mermaid
flowchart LR
    Customer([Customer]) --> TPAP["TPAP<br/>Google Pay / PhonePe"]
    TPAP --> PSPBank["PSP Bank<br/>issues the VPA"]
    PSPBank --> NPCI["NPCI<br/>UPI Switch"]
    NPCI --> Issuer["Issuer Bank<br/>customer's actual bank"]
    NPCI --> AcqBank["Acquirer Bank"]
    AcqBank --> PAPG["PA / PG<br/>e.g. OpenPAPG"]
    PAPG --> Merchant([Merchant])
```

Not every UPI transaction routes through a PA/PG on the merchant side — a merchant can integrate directly with an acquiring bank's own UPI stack without a PA/PG in between at all. The diagram shows the *shape* most PAPG-relevant transactions take, not a claim that this exact path is the only one that exists.

**Why this matters for a PAPG specifically:** if OpenPAPG wants to accept UPI payments, it almost always integrates as a merchant-side technical layer sitting *in front of* one or more PSP Banks (or a bank's own UPI stack) — it is not, by default, a TPAP itself, and does not need to be one just to accept UPI payments from customers using their own existing UPI apps.

### TSP — a different, card-specific "T" acronym

Don't confuse **TPAP** (above, UPI-specific) with **TSP (Token Service Provider)** — a completely different concept from Part 12's tokenization discussion:

| Term | What It Is | Where It's Used |
|---|---|---|
| **TSP (Token Service Provider)** | The certified vault operator that generates and manages the mapping between a real card number (PAN) and its tokenized replacement, on behalf of a card network. | Each major card network runs or certifies its own TSP infrastructure (e.g., network tokenization services operated by Visa and Mastercard respectively) **[INDUSTRY — verify current certified TSP list per network]** |

A PAPG platform doesn't operate a TSP itself in almost any realistic scenario — it *calls* a card network's TSP as part of implementing tokenization (Part 12), the same way it calls NPCI's switch for UPI rather than building its own national payment network.

## 2.5 Putting It All Together: The Ecosystem as a Layered Stack

Sections 2.1–2.4 introduced RBI/NPCI, the rails, the participants, and PSP Banks/TPAPs one at a time. Stack them and one clean mental model falls out: Indian digital payments is built as **four layers**, each with a distinct technical or regulatory job — similar in spirit to how networking has physical, transport, and application layers. Nobody skips a layer; a consumer app can no more talk directly to NPCI than a browser can skip TCP and talk directly to fiber-optic cable.

```mermaid
flowchart TD
    subgraph L4["Layer 4 — Consumer Interface (TPAPs)"]
        direction LR
        TPAP["Google Pay / PhonePe / Amazon Pay — UI/UX, fraud patterns, rewards"]
    end
    subgraph L3["Layer 3 — Enablers & Middleware (PA / PG)"]
        direction LR
        PAPG["Razorpay / Cashfree / Pine Labs / OpenPAPG — one API instead of 50 bank integrations"]
    end
    subgraph L2["Layer 2 — Sponsoring & Custody (PSP Banks)"]
        direction LR
        PSP["HDFC / ICICI / Axis / Yes Bank — holds the account, validates, routes to NPCI"]
    end
    subgraph L1["Layer 1 — Core Infrastructure Rail (Clearing & Settlement)"]
        direction LR
        RAIL["RBI + NPCI — UPI / IMPS / NEFT / NACH switches. The plumbing. No consumer touches this directly."]
    end

    L4 --> L3 --> L2 --> L1
```

| Layer | Who's here | What it actually does | Classification |
|---|---|---|---|
| **1 — Core Infrastructure Rail** | RBI, NPCI | Operates the central clearing switches — UPI, IMPS, NEFT, NACH. Moves the actual money and sets the rules. No consumer interacts with this layer directly; it's the underlying plumbing. | **[REGULATORY]** |
| **2 — Sponsoring & Custody** | Licensed commercial banks acting as **PSP Banks** (e.g., HDFC Bank, ICICI Bank, Axis Bank, Yes Bank) | A fintech app cannot touch Layer 1's clearing rails directly — it needs a licensed bank to sponsor it onto the network. The PSP Bank holds the actual accounts, validates transactions, and routes data down into NPCI. | **[INDUSTRY]** — real bank names given as illustrative examples of the *role*, not an endorsement or current partnership list; verify who actually sponsors whom before citing specifics |
| **3 — Enablers & Middleware** | Payment Aggregators / Gateways (e.g., Razorpay, Cashfree, Pine Labs — and where OpenPAPG itself would sit) | Translates dozens of separate bank/network integrations into one simple API. A merchant wanting UPI, cards, net banking, and e-NACH all at once integrates one PA/PG instead of connecting to 50 banks individually — see Part 3's PG vs PA distinction for what's actually happening inside this layer. | **[INDUSTRY]** |
| **4 — Consumer Interface** | TPAPs (e.g., Google Pay, PhonePe, Amazon Pay) — see Part 2.4 | The hyper-competitive front-end consumers actually download and use. Focuses entirely on UI/UX, customer acquisition, fraud detection patterns, and value-added features (rewards, bill pay, expense tracking) — captures customer intent and passes the payment payload down to Layer 2. | **[INDUSTRY]** |

> **Where does OpenPAPG sit?** Squarely in **Layer 3**. It is not a bank (Layer 2) and does not need to be a TPAP (Layer 4) — it integrates *with* Layer 2 (PSP Banks) below it and is integrated *by* merchants and, indirectly, Layer 4 apps above it. This is the same conclusion Part 2.4 already reached from the UPI-specific angle; this section is the general version of it.

### Worked Example: Scanning a QR Code, Layer by Layer

A customer opens PhonePe (Layer 4) and scans a merchant's QR code to pay ₹500.

```mermaid
sequenceDiagram
    actor C as Customer
    participant L4 as Layer 4: PhonePe (TPAP)
    participant L2 as Layer 2: Yes Bank (PSP Bank)
    participant L1 as Layer 1: NPCI (Core Rail)
    participant Issuer as Customer's Issuing Bank

    C->>L4: Scans QR, confirms ₹500
    L4->>L4: Packages payment intent, signs with device fingerprint
    L4->>L2: Forwards signed payload
    L2->>L2: Verifies the customer's UPI handle (VPA)
    L2->>L1: Forwards the debit instruction
    L1->>Issuer: Routes to the customer's actual bank
    Issuer-->>L1: Debits ₹500, returns success + UTR
    L1-->>L2: Success token travels back up
    L2-->>L4: Confirms to the TPAP
    L4-->>C: "Payment Successful" shown in-app
```

1. **Layer 4 (PhonePe/TPAP)** captures the scan, reads the amount, packages the payment intent, and signs it with the device fingerprint.
2. It pushes this payload down to **Layer 2 (its sponsoring PSP Bank)**.
3. **Layer 2** verifies the customer's UPI handle and forwards the debit instruction to **Layer 1 (NPCI)**.
4. **Layer 1** routes the request to the customer's actual issuing bank, which debits the funds; a success token (with a UTR — Part 2.2) travels back up the exact same chain to the customer's screen.

Notice this is the same event Part 1.2's tea-stall QR example and Part 4's full lifecycle already walk through — this section just makes the **layer boundaries** explicit, which matters most when you're deciding, as a builder, which layer your own product actually belongs in (see the OpenPAPG callout above).

**[INDUSTRY]** — Every company name in this section (bank or TPAP) is a real, illustrative example of who typically occupies that role today, not a regulatory requirement or a claim about current partnerships. Company presence and partnerships in this market change; verify current specifics before citing them anywhere that matters.

## 2.6 Bank & Card Rails, Compared Concretely

Part 2.2 introduced the rails at a glance. Here they are again, compared on the dimensions that actually matter when building a PAPG — settlement type, live limits, and operating hours **[REGULATORY — limits and thresholds change by RBI/NPCI circular; verify current figures directly at rbi.org.in / npci.org.in before citing in any real document]**:

| Rail | Settlement Type | Typical Limit | Operating Hours | Reference Number |
|---|---|---|---|---|
| **UPI** | Real-time, per-transaction ("push") | ₹1 lakh/day for most person-to-person payments; higher category-specific ceilings exist (up to ₹2 lakh for capital markets/insurance, ₹5 lakh for IPO/RBI Retail Direct subscriptions), and a separately raised daily ceiling applies to verified merchant categories | 24×7×365 | A 12-digit UPI transaction reference number |
| **IMPS** | Real-time, per-transaction | Commonly capped around ₹5 lakh per transaction — but set per bank/channel, not uniformly by NPCI | 24×7×365 (designed as an always-on rail from the start) | A UTR-style reference number, returned immediately |
| **NEFT** | Batch — 48 half-hourly settlement batches per day | No RBI-mandated minimum or maximum; the remitting bank may still apply its own cap | 24×7×365 since December 2019 (the old "bank hours only" restriction no longer applies) | A UTR (Unique Transaction Reference) |
| **RTGS** | Real-time, *gross* — each transaction settled individually, never netted with others | ₹2 lakh minimum, no maximum | 24×7×365 since December 2020 | A UTR |

**Why this distinction matters for a PAPG's bank-adapter layer (Part 9.2):** NEFT's batch model means a legitimately successful transfer can sit in a "pending" state for up to ~30 minutes waiting for the next batch — treating that as a failure and auto-retrying would risk creating a duplicate transfer. RTGS and IMPS, by contrast, settle individually and near-instantly, so a payment stuck "pending" for more than a few seconds on those rails is a genuine signal something needs investigating, not just "wait for the next batch."

**MDR and the RuPay/UPI carve-out [REGULATORY — this specific area is actively evolving; verify the current position directly at rbi.org.in before citing]:** RuPay debit cards and UPI transactions have carried a mandatory **zero Merchant Discount Rate (MDR)** since 1 January 2020, under Section 10A of the Payment and Settlement Systems Act, 2007 — a merchant pays nothing to the PA/bank for accepting these specific instruments, which is a significant part of why UPI adoption grew as fast as it did. Visa and Mastercard, as private international networks, are not covered by that carve-out — a PAPG charges (and itself pays upstream) real MDR on Visa/Mastercard transactions, commonly in the 0.4%–0.9% range for debit cards and meaningfully higher for credit cards, entirely separate from the zero-MDR UPI/RuPay-debit flow. **This is a live policy area, not settled history** — proposals to reintroduce a small MDR on larger UPI merchant transactions have been publicly discussed and reported. A PAPG's fee-calculation module (Part 16) should never hardcode "UPI = permanently zero fee" as an architectural assumption — MDR-by-instrument-type belongs in merchant-configurable data that can change when the regulation does, not in application logic.

**Card scheme differences beyond MDR [INDUSTRY — verify current specifics against each network's own published documentation before citing]:** RuPay, Visa, and Mastercard aren't interchangeable "card networks" with only a fee difference between them:

| | **RuPay** | **Visa / Mastercard** |
|---|---|---|
| **Ownership** | Built and operated by NPCI — India's own domestic scheme | Privately owned, US-based, operate internationally |
| **Processing** | Transaction data stays within India's domestic processing infrastructure | Routed through the network's own global processing infrastructure |
| **UPI interoperability** | A RuPay *credit* card can be linked directly to a UPI app and used for UPI QR payments — a capability specific to RuPay, not available for Visa/Mastercard credit cards in India | Not linkable to UPI in the same native way |
| **International acceptance** | Growing, but historically more limited outside India | Broad, long-established international acceptance |
| **Typical government/financial-inclusion role** | Commonly the default card issued under government financial-inclusion schemes (e.g., Jan Dhan accounts) | Not typically the default for those specific schemes |

**A worked IMPS example, end to end:** unlike UPI's app-mediated VPA flow (Part 2.4), IMPS moves money using nothing but an account number and IFSC code — useful for a PAPG to model explicitly since it's the rail most likely to be misunderstood as "basically UPI":

```mermaid
sequenceDiagram
    participant Customer
    participant RemBank as Remitting Bank
    participant NPCI as NPCI (IMPS Switch)
    participant BenBank as Beneficiary Bank
    Customer->>RemBank: Initiate transfer (account number + IFSC + amount)
    RemBank->>NPCI: Forward transfer request
    NPCI->>BenBank: Route to beneficiary's bank
    BenBank-->>NPCI: Credit confirmed
    NPCI-->>RemBank: Success + reference number
    RemBank-->>Customer: Success, reference number shown immediately
```

Every hop above happens in seconds, individually — there is no batch step anywhere in this chain, which is exactly why IMPS (like RTGS) shouldn't be modeled with the same "tolerate a pending state for a while" logic a PAPG correctly uses for NEFT.

**UPI's own product variants [REGULATORY/INDUSTRY — verify current limits directly at npci.org.in before citing, as these have been revised more than once]:** "UPI" isn't one single product either — a PAPG aiming for broad reach may need to account for variants with genuinely different limits and mechanics:

| Variant | Purpose | Typical Limit |
|---|---|---|
| **UPI Lite** | An on-device balance for small, low-friction offline-capable payments, without hitting the core UPI switch (and its per-transaction AFA) for every tiny payment | ₹1,000 per transaction; ₹5,000 total balance held on-device |
| **UPI 123Pay** | UPI access for feature phones without a smartphone/internet connection, via IVR calls, missed-call flow, or sound-based proximity payment | Historically raised from ₹5,000 to ₹10,000 per transaction, with a ₹1 lakh daily ceiling |

A PAPG that only tests against standard smartphone-app UPI risks silently mishandling both of these — a UPI Lite payment, for instance, settles against a pre-funded on-device balance rather than triggering a fresh bank debit per transaction, which has real implications for how a PAPG's reconciliation module (Part 15) should expect that specific payment's trail to look.

---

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

---

# PART 4 — The Complete Payment Lifecycle

## 4.1 The Full Chain, End to End

```text
Customer
   ↓  (clicks "Pay")
Merchant Website/App
   ↓
Frontend (checkout UI)
   ↓
Backend (merchant's server creates an Order)
   ↓
Payment Gateway (captures & encrypts payment details, routes the request)
   ↓
Payment Aggregator (accepts the funds into the nodal account)
   ↓
Payment Method Rail (UPI / Card Network / Net Banking / Wallet)
   ↓
Payment Network / Switch (NPCI, Visa, Mastercard, or the bank's own systems)
   ↓
Issuer (customer's bank — authenticates & debits)
   ↓
Response travels back up the same chain
   ↓
Webhook (PAPG notifies the merchant's backend asynchronously)
   ↓
Transaction State is updated (SUCCESS / FAILED / PENDING)
   ↓
Ledger entry recorded
   ↓
Settlement (later, in a batch)
   ↓
Reconciliation (later, verifying it all matches)
   ↓
Merchant sees the money in their real bank account
```

<div class="diagram-block">
  <img src="assets/images/pg_e2e_sequence_and_state_machine.svg" alt="Animated end-to-end payment sequence and state diagram" loading="lazy">
  <p class="diagram-caption">The same chain as an animated sequence flow, paired with the state machine from Part 5.</p>
</div>

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Message flow and money flow are not the same thing.</strong> The chain above shows requests and responses — data moving between systems. The actual money doesn't move on the same schedule, or always along the exact same path. A "success" message can arrive in under a second; the money it describes might not actually settle into the merchant's bank account for a full business day (Part 3.2). Treating "the message says success" as interchangeable with "the money has arrived" is one of the most common design mistakes in this domain — see 4.1.1 below.</p>
</div>

### 4.1.1 Message Flow vs. Money Flow

Every diagram in this guide showing arrows between boxes — including the chain above — is a **message flow** diagram: it shows requests, responses, and notifications. It is *not* automatically also a diagram of when or how money physically moves. These are two separate things a PAPG has to track separately.

| | **Message Flow** | **Money Flow** |
|---|---|---|
| **What it shows** | API calls, responses, webhooks, status updates | Which account debits, which account credits, and when |
| **Speed** | Often sub-second to a few seconds | Ranges from "held, not moved" (a card authorization) to "next business day" (settlement) |
| **Where it's recorded** | `payment_events` (Part 21.3) — an audit trail of what was *communicated* | `ledger_entries` (Part 21.3) — a record of what *actually moved* |
| **Can they disagree?** | Yes — this is exactly Part 8's scenario 7 ("customer debited, transaction still pending"): the message flow says nothing happened, but the money flow already moved | — |

```mermaid
flowchart LR
    subgraph MSG["Message Flow (fast, request/response)"]
        direction LR
        C1[Customer] --> M1[Merchant] --> PG1[PG/PA] --> N1[Network] --> I1[Issuer] -.response.-> PG1 -.webhook.-> M1
    end
    subgraph MONEY["Money Flow (slower, on its own schedule)"]
        direction LR
        CustAcct[Customer's Account] -->|debit| Nodal[Nodal/Escrow Account] -->|T+1 settlement| MerchAcct[Merchant's Account]
    end
    MSG -.does not imply.-> MONEY
```

**Why this distinction matters architecturally:** a system that only tracks message flow (API responses, webhook delivery) has no way to independently catch the scenario where the money moved but the message didn't arrive, or the message said success but the money never actually settled. That independent check is reconciliation's entire job (Part 15) — reconciliation exists *specifically because* message flow and money flow can drift apart, and something has to compare them against each other rather than trusting either one alone.

## 4.2 Step-by-Step, Explained

1. **Customer clicks "Pay."** The frontend collects the payment method choice (UPI, card, etc.).
2. **Merchant backend creates an Order.** This records *intent*: "Customer wants to pay ₹999 for Order #1234." No money has moved yet.
3. **Payment Gateway captures details.** The customer's UPI ID, card number, or bank choice is captured securely (ideally the PG's own hosted fields/SDK, so the merchant's own servers never see raw card numbers — this matters hugely for security, covered in Part 12).
4. **Request is routed.** The PG picks the right adapter (UPI adapter, card-network adapter, etc.) and sends the authorization request onward.
5. **Issuer responds.** The customer's own bank checks balance/limit, runs fraud checks, and asks for authentication (UPI PIN, OTP, biometric).
6. **Response flows back.** Success, failure, or "still processing" flows back up through the network, the PG, and to the merchant.
7. **Webhook fires.** Because the customer's browser/app might already be closed by the time final confirmation arrives, the PAPG also sends a separate, asynchronous **webhook** — a server-to-server notification — to the merchant's backend, so the merchant's systems find out even if the customer never sees the final screen.
8. **State is recorded.** The transaction's status is written to the database as one of a small set of allowed values (Part 5 covers this precisely).
9. **Ledger entry is made.** A permanent, auditable record of exactly how much moved, from where, to where.
10. **Settlement happens later**, usually the next business day, in a batch (Part 24).
11. **Reconciliation happens after that**, comparing internal records against the bank's own records to catch any mismatch (Part 15).

## 4.3 What Happens in Every Realistic Scenario

For each of the following, this guide answers: **what happened → why → what the system should do → what status is stored → what the customer sees → what the merchant sees → what the backend does → what QA should verify → what should be logged.**

### Successful Payment
- **What/why:** Customer authenticated correctly, issuer approved, funds moved.
- **System should:** Mark `SUCCESS`, fire webhook, write ledger entry.
- **Status stored:** `SUCCESS` / `CAPTURED`.
- **Customer sees:** Green confirmation screen.
- **Merchant sees:** Webhook `payment.success`, order fulfilled.
- **Backend does:** Updates order status, triggers fulfillment.
- **QA verifies:** Correct amount, correct payment ID, webhook payload matches the actual transaction, idempotency (retrying the same request doesn't create a second charge).
- **Logs:** Transaction ID, amount, method, timestamp, bank reference number (UTR/RRN).

### Failed Payment
- **What/why:** Issuer explicitly declined — insufficient funds, wrong PIN, fraud block, expired card.
- **System should:** Mark `FAILED` immediately, no money should have moved, allow retry.
- **Customer sees:** Clear failure reason where possible ("Insufficient balance") — not a generic unhelpful error.
- **Merchant sees:** Webhook `payment.failed`.
- **QA verifies:** No ledger entry was created for a failed payment; the specific decline reason is preserved for support/debugging.

### Card Authentication Succeeds, Authorization Fails
- **What/why:** A card payment where the customer *does* complete 3D Secure/AFA correctly (Part 7.5) — proving they really are the cardholder — but the issuer then declines the actual authorization anyway (insufficient funds, a risk hold on the account, an exceeded limit). This is a genuinely different failure from "Failed Payment" above, and this guide's own state machine (Part 5.2) was specifically restructured to be able to represent it as a distinct path, not collapsed into one generic `FAILED`.
- **Business explanation:** proving *who you are* and the bank agreeing to *release money* are two separate questions, answered by two separate systems (the issuer's ACS for authentication, the issuer's core authorization system for the actual funds decision) — passing the first doesn't guarantee the second.
- **Technical flow:** `INITIATED → AUTHENTICATION_PENDING → AUTHORIZATION_PENDING → FAILED`. The transition into `AUTHORIZATION_PENDING` only happens *because* authentication succeeded — a payment that never even reaches this state failed at a different, earlier step (Part 5.3's matrix shows both paths explicitly).
- **API flow:** the client sees the same `POST /v1/payments` → status-polling pattern as any other payment (Part 18); nothing about the request shape differs. The distinguishing signal is entirely in the final `status` value and its accompanying decline reason.
- **State transitions:** see above — this is precisely why `AUTHENTICATION_PENDING` and `AUTHORIZATION_PENDING` need to be two states, not one.
- **Money movement:** none. Authentication alone never holds or moves funds — only a successful *authorization* would have (and even then, only as a hold, not a movement, until capture).
- **Ledger:** no entry — matches the "Failed Payment" rule that a failed payment produces no ledger record at all.
- **Webhook:** `payment.failed`, with a decline reason that a well-built system can distinguish from an authentication-stage failure (e.g., `authorization_declined` vs. `authentication_failed`) — collapsing both into one generic `payment_failed` reason code throws away information a merchant's own support team genuinely needs.
- **Customer sees:** "Your bank declined this payment" — not "please try verifying again," since re-attempting authentication won't fix a bank-side decline.
- **Merchant sees:** the same `payment.failed` webhook as any other decline, but ideally with the reason distinguishing "customer failed verification" (a customer-side problem) from "bank declined" (not something the merchant or customer can immediately fix by retrying the same card).
- **QA verifies:** a mocked issuer that approves authentication but declines authorization actually produces `AUTHENTICATION_PENDING → AUTHORIZATION_PENDING → FAILED`, not a state machine that jumps straight from `AUTHENTICATION_PENDING` to `FAILED` and silently loses the fact that authentication itself had succeeded.

### Pending Payment
- **What/why:** The PAPG sent the request, but hasn't received a definitive answer yet — the bank is slow, or the network is congested.
- **System should:** Mark `PENDING`, **never assume success or failure**, and actively poll or wait for a delayed callback to resolve it.
- **Customer sees:** "Processing, please wait" — not stuck forever; a defined timeout should eventually resolve this one way or another.
- **QA verifies:** The system has an actual resolution mechanism (polling job, reconciliation-based cleanup) for pending transactions — not just a status that silently never updates.

### Timeout
- **What/why:** No response arrived within the expected time window at all.
- **System should:** Treat as `PENDING`, not `FAILED` — a timeout means "unknown," not "no."
- **QA verifies:** The system does **not** silently mark a timed-out payment as failed and let the merchant re-charge the customer, risking a double debit.

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>A timeout does not automatically mean the payment failed.</strong> It means the PAPG stopped waiting for an answer — the bank may still be processing it, and the money may still move seconds or minutes later. Marking a timeout as `FAILED` and letting the merchant charge the customer again, on the assumption "it definitely didn't work," is exactly how a genuine double-debit happens in production. Treat a timeout the same way you'd treat "I don't know yet," because that's what it actually is.</p>
</div>

### Customer Debited but Merchant Not Updated
- **What happened:** The bank successfully debited the customer, but the confirmation message back to the PAPG was lost (network drop, server crash, webhook delivery failure).
- **Why this is dangerous:** From the merchant's point of view, nothing happened — but the customer's money is genuinely gone.
- **System should:** Detect this via reconciliation (comparing the bank's settlement file against internal records) and auto-resolve it — either complete the order or trigger an automatic refund.
- **QA verifies:** Simulate exactly this by intentionally dropping a webhook in a test environment and confirming reconciliation catches and fixes it.

### Merchant Updated but Bank Response Delayed
- **What happened:** The PAPG's own systems marked success optimistically (rare, and usually a design flaw) or received an early, unconfirmed signal.
- **System should:** Never mark success without an authoritative bank/network confirmation. If this pattern exists in a design, it is a bug, not a feature.

### Duplicate Request
- **What happened:** The customer double-clicked "Pay," or the merchant's app retried a network call that actually succeeded the first time.
- **System should:** Recognize the duplicate using an **idempotency key** (explained fully in Part 9) and return the *original* result instead of processing a second charge.
- **QA verifies:** Sending the exact same payment request twice results in exactly one charge, not two.

### Duplicate Callback
- **What happened:** The bank/network sends the same success notification twice (common — most payment networks guarantee "at-least-once" delivery, not "exactly-once").
- **System should:** Recognize the duplicate by transaction ID and safely ignore the repeat — never apply the same ledger credit twice.

### Retry
- **What happened:** A previous attempt failed or timed out, and the system (or the customer) tries again.
- **System should:** Use the same idempotency key logic so retries are always safe.

### Reversal
- **What happened:** An authorized-but-not-yet-captured payment (common with cards) is cancelled before completion.
- **System should:** Release the customer's held funds back — no money should have permanently moved.

### Refund (Partial and Full)
- **What happened:** A *completed* payment is being returned, in full or in part.
- **System should:** Create a new, linked ledger entry (never delete or edit the original transaction — financial records must be immutable, covered in Part 21), send funds back via the original payment method, notify both parties.
- **QA verifies:** A partial refund cannot exceed the original amount; multiple partial refunds sum correctly; refunded amount is excluded from future settlement to the merchant.

### Settlement Failure
- **What happened:** The scheduled transfer of net funds to the merchant's bank account itself fails (wrong account details, bank system down).
- **System should:** Retry with alerting, never silently drop the merchant's payout, provide visibility into failed settlement batches.

### Reconciliation Mismatch
- **What happened:** Internal records and the bank's own records disagree on some transaction.
- **System should:** Flag it for investigation automatically rather than either ignoring it or blindly trusting one source over the other. Covered fully in Part 15.

---

# PART 5 — The Transaction State Machine

## 5.1 Why a Strict State Machine Matters

A payment isn't just "success or fail." It moves through a small number of well-defined states, and — critically — **only certain transitions between states are allowed.** A payment that's already `SUCCESS` should never be able to silently become `FAILED` later, for example, because that would mean money that was already delivered is now unaccounted for.

## 5.2 The Core States

**A note on scope before the diagram:** the base machine below covers UPI/Net Banking (`PROCESSING`) and the general card flow (`AUTHORIZED`) at the level of detail most of this guide operates at. Part 7.5 goes one level deeper specifically for cards and introduces `AUTHENTICATION_PENDING`/`AUTHORIZATION_PENDING` as the 3DS-aware version of what this diagram shows as a single `INITIATED → AUTHORIZED` step — this section now reflects that same split, so the two parts of this guide agree with each other rather than one promising detail the other doesn't show.

```mermaid
stateDiagram-v2
    [*] --> CREATED: Merchant creates an Order
    CREATED --> INITIATED: Customer starts paying
    INITIATED --> AUTHENTICATION_PENDING: Card flow — 3DS/AFA challenge sent (Part 7.5)
    AUTHENTICATION_PENDING --> AUTHORIZATION_PENDING: Authentication succeeds
    AUTHENTICATION_PENDING --> FAILED: Authentication fails, or customer abandons the challenge
    AUTHORIZATION_PENDING --> AUTHORIZED: Issuer approves, funds held
    AUTHORIZATION_PENDING --> FAILED: Issuer declines authorization
    INITIATED --> PROCESSING: UPI/Net Banking flow — request sent to bank
    PROCESSING --> SUCCESS: Bank confirms debit
    PROCESSING --> FAILED: Bank declines
    PROCESSING --> PENDING: No definitive answer yet
    AUTHORIZED --> SUCCESS: Merchant captures the held funds
    AUTHORIZED --> FAILED: Authorization expires or is voided
    PENDING --> SUCCESS: Delayed confirmation arrives
    PENDING --> FAILED: Delayed confirmation arrives, or timeout window expires
    SUCCESS --> REFUNDED: Refund issued
    SUCCESS --> PARTIALLY_REFUNDED: Partial refund issued
    SUCCESS --> DISPUTED: Chargeback raised
    FAILED --> [*]
    REFUNDED --> [*]
```

<div class="diagram-block">
  <img src="assets/images/payment_state_machine_fsm_animated.svg" alt="Animated finite state machine diagram of payment status transitions" loading="lazy">
  <p class="diagram-caption">The same state machine, animated. (Predates the `AUTHENTICATION_PENDING`/`AUTHORIZATION_PENDING` split above — treat the Mermaid diagram as current.)</p>
</div>

**Why this split matters, concretely (this is the exact scenario Part 4.3 walks through end to end):** without these two states, a card payment that fails 3DS authentication and one that passes authentication but gets declined by the issuer look identical from the outside — both just become `FAILED`. That's the wrong customer experience (one is "your bank blocked this," the other is "you didn't complete the verification step") and the wrong QA signal (they're different bugs if they happen unexpectedly). Every ❌ in the matrix below is still a scenario your automated tests should explicitly try to force and confirm the system rejects.

## 5.3 The State Transition Matrix

| From \ To | CREATED | INITIATED | AUTH­ENTI­CATION_ PENDING | AUTH­ORI­ZATION_ PENDING | PROCESSING | AUTHORIZED | SUCCESS | FAILED | PENDING | REFUNDED |
|---|---|---|---|---|---|---|---|---|---|---|
| **CREATED** | — | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **INITIATED** | ❌ | — | ✅ | ❌ | ✅ | ❌ | ❌ | ❌ | ❌ | ❌ |
| **AUTHENTICATION_PENDING** | ❌ | ❌ | — | ✅ | ❌ | ❌ | ❌ | ✅ | ❌ | ❌ |
| **AUTHORIZATION_PENDING** | ❌ | ❌ | ❌ | — | ❌ | ✅ | ❌ | ✅ | ❌ | ❌ |
| **PROCESSING** | ❌ | ❌ | ❌ | ❌ | — | ❌ | ✅ | ✅ | ✅ | ❌ |
| **AUTHORIZED** | ❌ | ❌ | ❌ | ❌ | ❌ | — | ✅ | ✅ | ❌ | ❌ |
| **PENDING** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ✅ | ✅ | — | ❌ |
| **SUCCESS** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ | ✅ |
| **FAILED** | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | ❌ | — | ❌ | ❌ |

Every ❌ in this table is a scenario your automated tests should explicitly try to force — and confirm the system correctly *rejects* it — because in a financial system, an "impossible" state transition being silently allowed is exactly how money gets lost or duplicated.

## 5.4 Every State, at a Glance

| State | Terminal? | Retryable? | Has Money Actually Moved? | Webhook Fires? |
|---|---|---|---|---|
| `CREATED` | No | — | No | No |
| `INITIATED` | No | Yes | No | No |
| `AUTHENTICATION_PENDING` | No | No — customer must complete or abandon the challenge in front of them | No | No |
| `AUTHORIZATION_PENDING` | No | No — waiting on the issuer's own response | No | No |
| `PROCESSING` | No | No — waiting on the bank/network's own response | No | No |
| `AUTHORIZED` | No | No | **Held, not moved** — the customer's funds are blocked but not yet captured | Yes — `payment.authorized` |
| `PENDING` | No | N/A — this state itself represents "we don't know yet," not something to retry | Unknown until resolved — this is exactly why it can't be treated as either success or failure | No (until resolved) |
| `SUCCESS` | Yes (for the payment itself — refunds branch off it) | No | **Yes** | Yes — `payment.success` |
| `FAILED` | Yes | Yes — a *new* payment attempt, not a retry of this one | No | Yes — `payment.failed` |
| `REFUNDED` | Yes | No | Yes — money moved back out | Yes — `payment.refunded` |
| `PARTIALLY_REFUNDED` | No — more refunds can still follow | No | Yes — partially | Yes — `payment.refunded` |
| `DISPUTED` | No — resolves to `WON`/`LOST` per Part 7.12 | No | Already moved; now contested | Yes — `payment.disputed` |

## 5.5 Idempotency, Race Conditions, and Concurrent Callbacks

**Idempotency** means: if the exact same request reaches the server more than once, the result is the same as if it had only happened once — no duplicate side effects.

**[TECHNICAL]** The standard way to implement this is an **idempotency key**: a unique value the client generates and sends with the request. The server stores "I've already processed this exact key" and, on a repeat, returns the original stored result instead of processing it again.

**The exact scenario this exists to prevent, shown end to end:**

```mermaid
sequenceDiagram
    actor Client
    participant API as Payment API
    participant DB as Database

    Client->>API: POST /payments (Idempotency-Key: abc123)
    API->>DB: Create payment record
    DB-->>API: Created
    API-->>Client: 201 Created (but the response is lost in transit)
    Note over Client,API: Network drops. Client never receives the response<br/>and has no idea whether the payment actually happened.
    Client->>API: POST /payments (same Idempotency-Key: abc123) — retry
    API->>DB: Look up key "abc123" first, before creating anything
    DB-->>API: Already processed — here's the original result
    API-->>Client: 201 Created (the SAME payment, not a new one)
```

The client did the only safe thing it could do — retry, since it genuinely couldn't tell whether the first attempt succeeded. The server did the only safe thing *it* could do — check the idempotency key **before** touching the database again, not after. Get that ordering backwards (create first, check for duplicates as an afterthought) and the exact race this diagram exists to prevent becomes possible again under load, even though the code "has idempotency" in some form.

**Race conditions** happen when two things try to update the same transaction's state at almost the same instant — for example, a webhook saying "SUCCESS" arrives at the same moment a scheduled timeout job is about to mark the same transaction "FAILED." Without protection, both could partially apply, corrupting the state.

**[DESIGN CHOICE]** Common solutions: database-level row locking during a state transition, or a distributed lock (often built on Redis) that ensures only one process can update a given transaction's state at a time.

**Concurrent callbacks** — the same underlying problem, specifically when a payment network sends the "final" notification more than once (common, since most networks guarantee at-least-once delivery, not exactly-once). The fix is the same: check "have I already processed this transaction ID to a terminal state?" before applying any update.

---

# PART 6 — Product Requirements: Turning Business Needs Into a Buildable Spec

## 6.1 The Standard Documents

| Document | Full Name | Purpose |
|---|---|---|
| **BRD** | Business Requirements Document | What the *business* needs and why, in business language |
| **PRD** | Product Requirements Document | What the *product* should do, from a user's point of view |
| **FRD** | Functional Requirements Document | Precise, testable functional behavior |
| **API Specification** | — | The exact technical contract developers build against (often OpenAPI/Swagger format) |
| **Acceptance Criteria** | — | The specific, checkable conditions that define "this feature is done" |
| **User Stories** | — | "As a [role], I want [goal], so that [benefit]" — a lightweight requirement format |
| **NFRs** | Non-Functional Requirements | How well the system must perform — speed, uptime, security — not just what it does |
| **SLA / SLO** | Service Level Agreement / Objective | A committed (SLA) or targeted (SLO) measurable promise, e.g. "99.9% of API calls respond within 500ms" |

## 6.2 Example Requirements, Written Properly

**Feature: Merchant Onboarding**
- *User story:* As a new merchant, I want to submit my business documents and get verified, so that I can start accepting payments.
- *Acceptance criteria:* PAN and GST numbers are validated against their expected formats; KYC documents are collected before the merchant account is activated; a merchant cannot go live without passing all mandatory checks.
- *NFR:* Document upload must support files up to a defined size limit and complete within a reasonable time on a typical mobile connection.

**Feature: Payment Initiation**
- *User story:* As a customer, I want to pay for my order using UPI, so that I don't have to enter card details.
- *Acceptance criteria:* A payment request with a valid, positive integer amount and a supported currency creates a transaction in `INITIATED` state; an invalid amount (zero, negative, non-integer paise) is rejected with a clear error before any bank call is made.
- *NFR:* Payment initiation API responds within a defined latency target (e.g., under 300ms for the initiation call itself, excluding the bank's own response time).

**Feature: Refund**
- *Acceptance criteria:* A refund cannot exceed the original transaction's remaining refundable amount; a refund on an already-fully-refunded transaction is rejected; the refund reference is permanently linked to the original transaction.

**Feature: Webhook**
- *Acceptance criteria:* Every state-changing event fires exactly one logical webhook (duplicates are marked as such via a delivery-attempt counter, not treated as new events); webhook delivery is retried on failure using a backoff schedule; each webhook payload is signed so the receiver can verify it genuinely came from the PAPG.

Requirements for Payment Status, Settlement, Reconciliation, Reports, and Dashboard follow the same shape — user story, checkable acceptance criteria, and relevant NFRs — and are expanded further in Parts 4, 9, 15, and 24.

---

# PART 7 — Complete Product Module Breakdown

Below, every module a real PAPG platform needs is described with: purpose, primary users, core functional requirements, representative APIs, key database entities, events it emits, security considerations, QA focus areas, realistic failure scenarios, what should be monitored, and its dependencies on other modules. The most central modules (Payment Initiation/Processing, Merchant Management, Ledger, Webhooks) get full depth; the remaining modules are covered concisely but completely enough to design and test each one.

## 7.1 Merchant Management & Onboarding

- **Purpose:** Register, verify, and manage the businesses using the platform.
- **Users:** Merchant admins, internal Operations/Compliance staff.
- **Functional requirements:** Collect business details, KYB documents, bank account for settlement; run verification checks; support merchant status (`PENDING`, `ACTIVE`, `SUSPENDED`, `REJECTED`); allow configuration of settlement cycle, fee structure, and enabled payment methods.
- **APIs (illustrative):** `POST /merchants`, `GET /merchants/{id}`, `PATCH /merchants/{id}/status`.
- **DB entities:** `merchants`, `merchant_documents`, `merchant_bank_accounts`, `merchant_settings`.
- **Events:** `merchant.created`, `merchant.activated`, `merchant.suspended`.
- **Security:** Documents (PAN, GST certificates, bank proof) are sensitive PII — encrypt at rest, restrict access by role.
- **QA scenarios:** Duplicate PAN/GST rejected; merchant cannot accept payments before activation; suspending a merchant immediately blocks new payment initiation but does not affect already-completed settlements.
- **Failure scenarios:** Document verification service unavailable — onboarding should queue, not silently fail.
- **Monitoring:** Time-to-activation, rejection rate, documents pending review.
- **Depends on:** KYC module (7.2), Configuration module (7.14).

<div class="diagram-block">
  <img src="assets/images/merchant_management_lifecycle_and_mdr_animated.svg" alt="Animated merchant onboarding lifecycle and MDR fee flow diagram" loading="lazy">
  <p class="diagram-caption">The merchant lifecycle from application through activation, and where the fee (MDR) is applied.</p>
</div>

## 7.2 KYC (Know Your Customer / Business)

- **Purpose:** Verify the real-world identity of merchants (and, depending on scope, high-value customers) to prevent fraud and comply with regulation.
- **Functional requirements:** Support multiple document types; support both automated verification (e.g., PAN/GST format + government database lookups) and manual review fallback.
- **QA scenarios:** Invalid document format rejected at upload; expired documents flagged; a merchant with an unresolved KYC flag cannot be activated regardless of other steps being complete.
- **Security:** This is some of the most sensitive data in the whole platform — apply the strictest access controls and audit logging (see Part 12) to every read of KYC data.

**KYC is the identity check. AML is the ongoing behavioral check — they are not the same module [REGULATORY — verify current text directly against RBI's KYC Master Direction and the Prevention of Money Laundering Act (PMLA), 2002 before citing]:** KYC answers "is this merchant who they claim to be, once, at onboarding." AML (Anti-Money Laundering) answers a different, continuous question: "does this merchant's *ongoing transaction behavior* look like it's being used to launder money," and it doesn't stop once onboarding is complete.

| AML Concept | What It Actually Requires |
|---|---|
| **Risk-Based Customer Due Diligence (CDD)** | Classify merchants into risk categories (not a flat one-size-fits-all check) and calibrate how much scrutiny each category gets — a high-risk-category merchant genuinely needs deeper checks than a low-risk one. |
| **Enhanced Due Diligence (EDD)** | Extra scrutiny for higher-risk merchants — larger transaction volumes, higher-risk business categories, or other flagged factors. |
| **Beneficial Ownership** | Identifying the *real* human(s) who ultimately own/control a merchant entity, not just the entity's registered name — a shell company's registered director isn't necessarily who actually controls it. |
| **Sanctions / PEP Screening** | Checking merchants (and, depending on scope, high-value transaction counterparties) against sanctions lists and Politically Exposed Person lists — a PAPG cannot simply not check this and claim it wasn't its job. |
| **Ongoing Transaction Monitoring** | Watching for patterns that don't match a merchant's declared business profile (e.g., a small stated retail business suddenly processing volumes consistent with something else entirely). |
| **STR (Suspicious Transaction Report)** | A formal report filed with the Director, FIU-IND (Financial Intelligence Unit – India), when a transaction pattern looks suspicious or when adequate CDD can't be completed for a customer — this is a *filing obligation*, not an internal decision the PAPG can simply resolve by closing the account quietly. |

**Why this belongs in the architecture, not just the compliance team's policy binder:** ongoing transaction monitoring and STR triggers need to be wired into the same event stream the fraud/risk engine (Part 7.11) already consumes — AML and fraud detection look at overlapping signals (velocity, unusual patterns) for different legal reasons, and a PAPG that builds fraud detection without also routing AML-relevant signals to a compliance review queue has built half the required system.

## 7.3 User Management, Authentication, Authorization / RBAC

- **Purpose:** Control who can log in and what they're allowed to do — both merchant-side users and internal PAPG staff.
- **Functional requirements:** Support login (password + MFA), session management, and **Role-Based Access Control (RBAC)** — e.g., a "Merchant Viewer" role can see transactions but not issue refunds; a "Merchant Admin" can do both; an internal "Support Agent" role can view but never directly move money.
- **QA scenarios:** A user without refund permission gets a `403 Forbidden` when attempting a refund via direct API call, even if the UI correctly hides the button (never trust the frontend alone to enforce permissions).
- **Security:** Passwords hashed with a strong, slow algorithm (never plain text or fast general-purpose hashes); sessions expire; MFA available at minimum for high-privilege roles.

## 7.4 Payment Initiation & Processing

- **Purpose:** The core engine — accepts a payment request, routes it, and drives it through the state machine (Part 5) to a terminal state.
- **Functional requirements:** Validate the request (amount, currency, merchant, payment method); create the transaction record; route to the correct payment-method adapter; handle the response (or lack of one) correctly per Part 4's scenario table.
- **APIs (illustrative):** `POST /payments`, `GET /payments/{id}`, `GET /payments/{id}/status`.
- **DB entities:** `payments`, `payment_attempts` (a payment can have multiple attempts if retried), `payment_events` (an append-only history of every state change).
- **Events:** `payment.initiated`, `payment.success`, `payment.failed`, `payment.pending`.
- **Security:** Never log raw card numbers or CVVs; use tokenization (Part 12) wherever the raw card data would otherwise need to be stored or passed around.
- **QA scenarios:** All scenarios from Part 4.3; all illegal transitions from Part 5.3's matrix are rejected.
- **Monitoring:** Success rate by payment method, average latency, timeout rate.
- **Depends on:** Payment Method Management (7.5), Ledger (7.11), Webhook Management (7.10).

## 7.5 Payment Method Management (UPI, Cards, Net Banking, Wallets)

- **Purpose:** Encapsulate the specific technical integration details of each payment rail behind a common internal interface, so the core Payment Processing module (7.4) doesn't need to know UPI-specific vs. card-specific logic directly.
- **Functional requirements per method:**
  - **UPI:** Support both "Collect" (merchant requests, customer approves in their app) and "Intent/QR" (customer scans/clicks and pays directly) flows.
  - **Cards:** Support the two-step authorize-then-capture flow; support 3D Secure authentication as mandated by RBI for card-not-present transactions **[REGULATORY — verify current requirement at rbi.org.in]** — see the dedicated breakdown below.
  - **Net Banking:** Redirect flow to the issuing bank's own portal and back.
  - **Wallets:** Integration with each supported wallet provider's own API.
- **QA scenarios:** Each method's specific failure modes are tested independently (wrong UPI PIN vs. expired card vs. wallet insufficient balance are different code paths with different correct behaviors).

**Who's who in a card payment, structurally [ILLUSTRATIVE — relationships, not one specific transaction's message flow]:**

```mermaid
flowchart LR
    Cardholder([Cardholder]) --> Merchant([Merchant])
    Merchant --> PG["PG<br/>captures & routes"]
    PG --> PA["PA<br/>Part 3.1"]
    PA --> Acquirer["Acquirer<br/>merchant-side bank"]
    Acquirer --> Network["Card Network<br/>Visa / Mastercard / RuPay"]
    Network --> Issuer["Issuer<br/>cardholder's bank"]
```

| Role | Who Does What |
|---|---|
| **Cardholder** | Owns the card, authenticates the transaction |
| **Merchant** | Sells the goods/service |
| **PG** | Technology layer — captures and routes the request (Part 3.1) |
| **PA** | Licensed entity — holds funds in transit (Part 3.1, 3.2) |
| **Acquirer** | The bank connected to the merchant/PA side |
| **Card Network** | Routes the request between acquirer and issuer, sets scheme rules (Part 2.6) |
| **Issuer** | The cardholder's own bank — authenticates and authorizes |

**The full card lifecycle, before drilling into any one stage:** a card payment is five distinct stages, each owned by a different party, not one undifferentiated "card payment" step:

```mermaid
sequenceDiagram
    actor Customer
    participant Merchant
    participant PG as PG / PA
    participant Acquirer
    participant Network as Card Network
    participant Issuer

    rect rgba(11, 102, 194, 0.06)
    note right of Customer: AUTHENTICATION
    Customer->>Merchant: Enters card details
    Merchant->>PG: Forwards for authentication (3DS - see below)
    PG->>Issuer: Authentication request
    Issuer-->>PG: Authenticated ✓
    end
    rect rgba(217, 119, 6, 0.06)
    note right of Customer: AUTHORIZATION
    PG->>Acquirer: Authorization request
    Acquirer->>Network: Route to network
    Network->>Issuer: Route to issuer
    Issuer-->>Network: Approved, funds held
    Network-->>Acquirer: Approved
    Acquirer-->>PG: AUTHORIZED
    end
    rect rgba(5, 150, 105, 0.06)
    note right of Customer: CAPTURE
    Merchant->>PG: Capture (e.g., on order shipment)
    PG->>Acquirer: Capture request
    Acquirer-->>PG: Captured — funds now move, not just held
    end
    rect rgba(124, 58, 237, 0.06)
    note right of Customer: CLEARING
    Acquirer->>Network: Clearing file (batched with other transactions)
    Network->>Issuer: Clearing file
    end
    rect rgba(220, 38, 38, 0.06)
    note right of Customer: SETTLEMENT
    Issuer->>Network: Interbank settlement
    Network->>Acquirer: Interbank settlement
    Acquirer->>PG: Funds reach the nodal account (Part 3.2)
    end
```

<div class="diagram-legend"><strong>Legend:</strong> each colored band is one stage, owned by a different party — the diagram deliberately does not compress them into fewer boxes, because a QA scenario or a bug report needs to be able to say which one of the five actually failed.</div>

**Why five stages, not one:** each stage can fail independently, with a different correct system response. Authentication failing (wrong OTP) is not the same bug class as authorization failing (issuer declines) — Part 4.3's "Card Authentication Succeeds, Authorization Fails" scenario exists specifically because collapsing these into one step makes that entire failure class invisible. Capture failing after a successful authorization means held funds that were never actually taken — a real customer-facing problem if forgotten (Part 25.4). Clearing and settlement are typically invisible to the PAPG's own application logic (they happen between the acquirer, network, and issuer on their own batch schedule) but are exactly why "authorized" and "money actually in the nodal account" can be separated by real time — reinforcing 4.1.1's message-flow-vs-money-flow point.

**3D Secure, concretely [REGULATORY/TECHNICAL — verify the current mandate text at rbi.org.in and the current EMVCo spec version at emvco.com before citing]:** RBI has required a second authentication factor beyond just the card number for card-not-present transactions since well before "3D Secure" became the industry's common name for it — this is RBI's own **Additional Factor of Authentication (AFA)** requirement, which the global EMV 3-D Secure protocol happens to satisfy. This is a closer look specifically at the **AUTHENTICATION** stage above — the actual message flow, once a card number is entered:

```mermaid
sequenceDiagram
    participant Customer
    participant Merchant as Merchant Checkout
    participant TDS as 3DS Server (PG/PA side)
    participant DS as Directory Server
    participant ACS as Issuer's ACS
    Customer->>Merchant: Enters card details
    Merchant->>TDS: Initiate authentication
    TDS->>DS: Transaction + device data
    DS->>ACS: Route to the card's issuing bank
    alt Low-risk, high-confidence transaction
        ACS-->>DS: Frictionless approval
        DS-->>TDS: Authenticated, no challenge needed
    else Risk score above threshold
        ACS-->>Customer: Challenge (OTP / bank app approval / biometric)
        Customer->>ACS: Completes challenge
        ACS-->>DS: Authentication result
        DS-->>TDS: Authenticated (or failed)
    end
    TDS->>Merchant: Proceed to authorization
```

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Authentication ≠ Authorization.</strong> They are two separate steps, handled by two separate parties. The issuer's ACS only confirms "this really is the cardholder" — it says nothing about whether the issuer will actually approve the money movement. A successful 3DS challenge does not guarantee a successful authorization.</p>
</div>

The key point for a PAPG's own architecture: authentication and authorization being separate is why the state machine (Part 5) needs a distinct `AUTHENTICATION_PENDING` state ahead of `AUTHORIZATION_PENDING`, not one combined "verifying" state — otherwise it becomes impossible to write a QA scenario that separates "3DS passed, authorization declined" from "3DS itself failed," even though those are two completely different failure modes with different customer-facing messages.

**Recurring payments: NACH vs. UPI AutoPay [REGULATORY — verify current thresholds at rbi.org.in before citing, as this framework has been actively updated]:** a PAPG supporting subscriptions/EMIs/SIPs needs to model two genuinely different mandate mechanisms, both governed by RBI's e-mandate framework for recurring payments:

| | **NACH / Bank e-Mandate** | **UPI AutoPay** |
|---|---|---|
| Registered against | The customer's bank account directly | The customer's UPI ID (VPA) |
| Who executes each debit | The bank, per the standing mandate | The customer's UPI app / PSP bank, per the standing mandate |
| Typical use | EMIs, insurance premiums, mutual fund SIPs — often larger-value, less "app-native" | Subscriptions, OTT, smaller recurring merchant charges — natively UPI-first |
| First debit | Requires full Additional Factor Authentication | Requires full Additional Factor Authentication |
| Subsequent debits under the standing limit | No fresh AFA required each time | No fresh AFA required each time |

Both mechanisms share the same core AFA-exemption principle: below a defined per-transaction threshold, only the *first* debit under a mandate needs full customer authentication — every debit after that runs automatically, provided the customer receives a notification ahead of each debit (a pre-debit notification window is itself an RBI requirement, not optional UX polish) and can cancel the mandate at any time. **A PAPG must never treat "recurring" as exempt from the debit-notification and cancellation requirements just because AFA itself is skipped for later debits** — those are two separate compliance obligations, and dropping either one is a real, auditable gap, not a UX shortcut.

**The NACH mandate lifecycle, concretely [INDUSTRY — verify current process/timelines directly against NPCI's own NACH documentation before citing]:** a PAPG's mandate module needs to model this as a real sequence of states, not a single "active/inactive" flag:

```text
Customer consents to the mandate (amount, frequency, validity period)
   ↓
Request forwarded through NPCI to the customer's bank
   ↓
Bank verifies and links the mandate to the customer's account,
issuing a UMRN (Unique Mandate Reference Number) — mandatory on
every subsequent transaction, amendment, and cancellation referencing
this mandate
   ↓
Recurring debits execute on schedule, each preceded by the
pre-debit notification described above
   ↓
Cancellation: customer requests cancellation (via the merchant/PAPG
or directly with their bank) — commonly reported as needing at least
a few working days' lead time before the next scheduled debit to
take effect reliably
```

**Why the UMRN matters architecturally:** it's the one identifier that ties every debit, amendment, and eventual cancellation back to the same originating mandate — a PAPG that doesn't persist it as a first-class field on its own mandate/subscription record will struggle to answer "which debits belonged to this specific customer authorization" during a dispute or an audit.

## 7.6 Refund Management & Reversal Management

- **Purpose:** Handle giving money back, correctly and traceably.
- **Functional requirements:** Support full and partial refunds; enforce that total refunds never exceed the original amount; support reversal of unfinished (authorized-but-not-captured) payments.
- **DB entities:** `refunds`, linked to the original `payments` record — never edits the original record.
- **QA scenarios:** Two partial refunds that together equal the full amount are both processed correctly and the transaction is then marked fully refunded, not left ambiguous.

```mermaid
sequenceDiagram
    actor Merchant
    participant PA as PA/PG
    participant Ledger
    participant Network as Acquirer/Network
    actor Customer

    Merchant->>PA: POST /payments/{id}/refund (Part 18.3)
    PA->>PA: Validate — does this exceed the remaining refundable amount?
    alt Valid
        PA->>Ledger: Record refund entry (never edits the original payment)
        PA->>Network: Initiate refund to the original payment method
        Network-->>Customer: Funds returned
        PA-->>Merchant: Webhook: payment.refunded
        Note over PA: Reconciliation (Part 15) later confirms<br/>the network's own records agree
    else Invalid (exceeds remaining amount)
        PA-->>Merchant: 422 REFUND_EXCEEDS_REMAINING_AMOUNT
    end
```

**Why the refund always returns to the *original* payment method, not a generic bank transfer:** this isn't just a UX convention — many networks and RBI's own consumer-protection expectations treat "refund to source" as the default, safest path, since it doesn't require separately re-verifying a totally different destination account belongs to the same customer.

## 7.7 Webhook Management

- **Purpose:** Reliably notify merchants of transaction events asynchronously.
- **Functional requirements:** Sign every payload (so the merchant can verify authenticity); retry failed deliveries with exponential backoff; provide a way for merchants to replay/re-fetch missed events.
- **Security:** Use a shared secret (HMAC signature) so merchants can reject forged webhook calls.
- **QA scenarios:** A merchant's endpoint returning `500` triggers retries on a backoff schedule, not an immediate abandon; after retries are exhausted, the event is still queryable via API so nothing is permanently lost.
- **Failure scenarios:** Merchant endpoint down for hours — the retry schedule and eventual dead-letter handling (Part 9) must not silently drop the notification.

```mermaid
flowchart TD
    A[Payment event occurs] --> B[PA/PG sends signed webhook]
    B --> C{Merchant endpoint responds 2xx?}
    C -->|Yes| D[Delivered ✓]
    C -->|No / timeout| E[Retry after backoff]
    E --> C
    E -.after N attempts.-> F[Dead-letter queue]
    F --> G[Still queryable via API — Part 18]
    F --> H[Ops alerted: retry queue depth, Part 13.2]
```

<div class="callout callout-misconception">
<div class="callout-title">⚠ Common Misconception</div>
<p><strong>Successful webhook delivery is not the same thing as financial truth.</strong> A webhook confirms "the merchant's server acknowledged receiving this message" — it says nothing about whether the underlying bank/network record actually agrees. A webhook can be delivered flawlessly for a payment that later turns out to be a duplicate, or fail to deliver at all for a payment that genuinely succeeded. <strong>Reconciliation (Part 15) is the only process that actually checks against the bank's own record</strong> — a merchant integration that treats "I got the webhook" as the final word, with no reconciliation behind it, has no independent way to ever catch scenario 7 from Part 8 (customer debited, merchant never notified).</p>
</div>

## 7.8 Settlement

- **Purpose:** Move net funds from the nodal account to each merchant's real bank account, on schedule. Full detail in Part 24.

## 7.9 Reconciliation

- **Purpose:** Verify internal records match the bank's own records. Full detail in Part 15.

## 7.10 Ledger

- **Purpose:** The permanent, auditable financial record of record. Full detail in Part 21.

## 7.11 Risk & Fraud

- **Purpose:** Detect and block suspicious transactions before (or shortly after) they complete.
- **Functional requirements:** Real-time rule-based scoring (velocity checks — "too many transactions from this card in 10 minutes"), device/IP reputation, configurable thresholds that route a transaction to `APPROVE`, `CHALLENGE` (extra verification), or `BLOCK`.
- **QA scenarios:** A transaction just above the block threshold is blocked; just below is challenged, not silently approved; legitimate customers aren't excessively blocked (false-positive rate is a real, measurable metric to track).

<div class="diagram-block">
  <img src="assets/images/inline_fraud_risk_engine_animated.svg" alt="Animated real-time fraud and risk scoring engine diagram" loading="lazy">
  <p class="diagram-caption">A transaction flowing through the APPROVE / CHALLENGE / BLOCK decision engine in real time.</p>
</div>

## 7.12 Dispute / Chargeback

- **Purpose:** Manage the formal process when a customer's bank forces a reversal, or when a customer raises a complaint about a specific UPI transaction through the network's own dispute channel.
- **Functional requirements:** Track dispute status (`OPENED`, `EVIDENCE_SUBMITTED`, `WON`, `LOST`); hold the disputed amount from settlement until resolved; notify the merchant with clear deadlines for submitting evidence.

**Two distinct dispute paths a real PAPG has to support, not one [INDUSTRY]:**

| Path | Who raises it | Where it's actually handled | Resolution window |
|---|---|---|---|
| **Card network chargeback** | Customer, via their issuing bank | The card network's own chargeback/arbitration process, using standardized reason codes, with the PAPG sitting on the acquirer side | Weeks, not days — evidence cycles between issuer, acquirer, and merchant |
| **UPI complaint via UDIR** | Customer, often directly from their PSP app | NPCI's own centralized dispute platform — not a generic support ticket the PAPG can resolve unilaterally | Fixed by NPCI's own TAT schedule (below), not negotiable per-merchant |

**NPCI's UDIR (Unified Dispute and Issue Resolution) [REGULATORY/INDUSTRY — NPCI-operated system; verify the current TAT table directly at npci.org.in before citing]:** launched in 2020 as an automated, API-driven replacement for the old manual, file-based way UPI complaints used to get resolved between banks. A PAPG that touches UPI should raise and track disputes through UDIR's API rather than inventing its own ad-hoc process, because NPCI's official Turn-Around-Times apply regardless of what the PAPG's own internal SLA promises:

| Dispute Type | Typical NPCI TAT |
|---|---|
| Transaction failed at the bank/switch but the customer was still debited | 1–3 working days (many are auto-reversed before a human-driven dispute is even needed) |
| Suspected fraud or a genuinely contested transaction requiring investigation | 10–15 working days |

- **QA scenarios:** A UDIR-raised dispute's status changes are reflected back into the PAPG's own dispute record (via webhook or scheduled poll against NPCI/the sponsor bank), not left to silently drift out of sync with the network's own state; a dispute that has crossed its expected TAT is surfaced to Operations as overdue rather than sitting unmonitored; a merchant cannot see or act on a UDIR-side dispute's raw NPCI reference before it's been correctly linked back to the original internal `payment_id`.

**Inside the card-network chargeback path: representment, pre-arbitration, arbitration [INDUSTRY — exact windows and fees are set by each card network's own operating regulations, which are licensed documents, not fully public; the figures below are commonly-reported industry figures, not sourced from an official Visa/Mastercard rulebook, and must be verified against the current signed network agreement before being relied on]:** a card chargeback isn't necessarily final the moment it's raised — there's a whole appeal-like process behind it that a PAPG's dispute module needs to model as real, distinct states, not a single "disputed" flag:

| Stage | What happens | Who acts | Commonly-reported window |
|---|---|---|---|
| **Chargeback raised** | The issuer forces the reversal, on the cardholder's complaint | Issuer, on the customer's behalf | — |
| **Representment** | The merchant (via the acquirer/PA) submits evidence to fight the chargeback | Merchant / acquirer / PA | Often reported as roughly 20–45 days, network-dependent |
| **Pre-arbitration** | If the issuer disagrees with the representment outcome, it can reopen the case with new evidence | Issuer | Often reported as roughly 30 days |
| **Arbitration** | An unresolved dispute escalates to the card network itself for a final, binding ruling | Card network | Final stage — the losing side is typically billed a real case-filing fee by the network |

**Why this matters for the PAPG's dispute state machine:** `WON` and `LOST` (from the status list above) are each reachable from *multiple* points in this chain — a merchant can win at representment and the story ends there, or win at representment and still lose later if the issuer escalates to pre-arbitration and then arbitration. A dispute record that only stores one flat status without preserving *which stage* produced that status makes it impossible to later analyze where the PAPG's own evidence-submission process is actually losing cases.

## 7.13 Reporting

- **Purpose:** Give merchants and internal teams visibility — transaction reports, settlement reports, tax-relevant statements.
- **Functional requirements:** Support date-range filtering, export (CSV/PDF), and role-based access to sensitive fields.

## 7.14 Notifications, Configuration, Admin Console, Merchant Dashboard, Operations Dashboard, Audit Logs

These supporting modules are described together since their patterns are similar:
- **Notifications:** Email/SMS to merchants and customers for key events (payment success, settlement completed).
- **Configuration:** Per-merchant settings (fee %, enabled methods, settlement cycle) stored centrally, cached for performance (Part 10), invalidated correctly when changed.
- **Admin Console / Operations Dashboard:** Internal tooling for support and operations staff — must enforce RBAC (7.3) strictly, since this is where the highest-privilege actions (manual refund, merchant suspension) happen.
- **Merchant Dashboard:** The merchant-facing UI — see Part 19 for detailed screen-by-screen design.
- **Audit Logs:** An immutable record of *who did what, when* — every manual refund, every merchant status change, every settings edit. Essential for both security investigations and regulatory audits.

---

# PART 8 — Real-World Failure Scenarios: What Can Go Wrong

For each scenario: **Problem → Cause → Detection → System Behavior → Recovery → QA Test.**

| # | Problem | Cause | Detection | Correct System Behavior | Recovery | QA Test |
|---|---|---|---|---|---|---|
| 1 | Bank timeout | Issuing bank's system is slow/overloaded | Request exceeds configured timeout | Mark `PENDING`, never assume success or failure | Poll bank status API or wait for delayed callback | Simulate a slow mock bank response, confirm status stays `PENDING`, not `FAILED` |
| 2 | PSP/network timeout | The card/UPI network itself is degraded | Same as above | Same as above | Same as above | Same |
| 3 | Network failure (client-side) | Customer's internet drops mid-payment | Client never receives a response, though the bank may have processed it | Backend remains authoritative; client should re-fetch status rather than assume | Client polls `GET /payments/{id}/status` on reconnect | Kill the client connection mid-flow, verify server-side state is still correct |
| 4 | Duplicate payment | Double-click, or a naive client retry without idempotency | Same idempotency key seen twice | Return the original result, do not create a second charge | N/A — prevented, not "recovered from" | Send the same request twice with the same idempotency key, expect one charge |
| 5 | Duplicate webhook | Network guarantees at-least-once delivery | Same event ID/transaction ID seen twice | Deduplicate by transaction ID before applying ledger effects | N/A — prevented | Send the same webhook payload twice, confirm ledger only updates once |
| 6 | Out-of-order webhook | Network delivery isn't guaranteed to preserve order | A "failed" webhook arrives after a "success" webhook for the same transaction (or vice versa) | Only accept transitions valid per the state matrix (Part 5.3); reject/log illegal transitions rather than blindly applying them | Investigate and manually resolve flagged illegal transitions | Send webhooks in the wrong order, confirm the illegal transition is rejected |
| 7 | Customer debited, transaction still pending | Confirmation message lost between bank and PAPG | Reconciliation (Part 15) finds a bank-side debit with no matching internal success | Reconciliation auto-resolves: complete the order or trigger refund | Automated reconciliation job, or manual ops review for edge cases | Simulate a dropped webhook, confirm nightly reconciliation catches and flags it |
| 8 | Merchant receives duplicate callback | Retry logic on the PAPG side didn't check delivery history | Merchant's webhook log shows the same event twice | Merchants should also dedupe by event ID defensively (documented expectation), but PAPG should minimize this from its own side | N/A | Verify webhook payloads include a unique, stable event ID for the merchant's own dedup logic |
| 9 | Database unavailable | Primary DB outage | Health checks fail | Fail closed on payment initiation (reject new payments clearly) rather than accepting requests it can't safely record | Failover to replica (Part 16), alert on-call | Chaos-test by killing the primary DB connection in a test environment |
| 10 | Redis (cache/lock) unavailable | Cache layer outage | Health checks fail | Distributed locks and idempotency checks must have a safe fallback (e.g., fail closed rather than silently skipping the lock) | Failover to a Redis replica or a degraded-but-safe mode | Kill the cache dependency, confirm the system doesn't silently allow double-processing |
| 11 | Kafka/queue unavailable | Messaging broker outage | Publish failures | Critical events (e.g., ledger writes) should not be lost — use durable, at-least-once delivery patterns with retry | Queue backlog processed once broker recovers | Simulate broker downtime, confirm events aren't silently dropped |
| 12 | Payment service itself unavailable | Deployment issue, crash, overload | Health checks / uptime monitoring | Circuit breaker (Part 13) should isolate the failure and fail fast rather than hang | Auto-restart, alert, horizontal scale-out | Load test past capacity, confirm graceful degradation, not a full outage |
| 13 | Settlement mismatch | Settlement file doesn't match internal expected payout | Automated comparison during settlement processing | Hold and flag the mismatched batch rather than paying out an unverified amount | Manual finance/ops review | Inject a deliberately wrong settlement file in a test environment |
| 14 | Reconciliation mismatch | Internal vs. bank records disagree | Daily reconciliation job | Flag for investigation (Part 15) | Manual review, root-cause fix | Inject an intentional mismatch, confirm it's flagged, not silently ignored |
| 15 | Incorrect fee calculation | MDR (merchant discount rate) logic bug | Fee doesn't match configured merchant rate | Should be caught by automated tests before reaching production | Recalculate and correct affected settlements | Unit test fee calculation against known merchant rate configurations |
| 16 | Incorrect ledger entry | Software bug in ledger-writing code | Ledger doesn't balance (debits ≠ credits) | Ledger integrity checks should run continuously, not just at audit time | Corrective entry (never edit/delete the original — see Part 21) | Automated job that verifies the ledger always balances to zero |
| 17 | Clock/timezone issue | Servers not synchronized, or timezone-naive timestamps | Settlement cutoff times inconsistent across services | Standardize all internal timestamps to UTC; only convert to local time (e.g., IST) for display | Manual correction, code fix | Test around midnight/date-boundary edge cases explicitly |
| 18 | Race condition | Two processes update the same transaction concurrently | Inconsistent final state under load | Use row-level locking or distributed locks around every state transition | Code fix, add locking | Concurrency test: fire the same update from multiple threads simultaneously |
| 19 | Sudden traffic spike | Flash sale, marketing campaign | Latency/error rate spikes | Auto-scaling and load shedding (Part 16) should absorb it gracefully | Scale out, queue excess load rather than crash | Load test with a simulated spike pattern, not just steady traffic |
| 20 | Dependency failure (any external bank/network) | The bank/network itself has an outage | Elevated error/timeout rate from a specific adapter | Circuit-break that specific adapter, route to alternatives if configured, fail clearly rather than hang the whole system | Automatic recovery once the dependency's health checks pass again | Simulate one bank adapter failing while others remain healthy, confirm isolation |

---

# PART 9 — Technology Stack Blueprint

For every technology below: what it is, why it exists, where it's used in a PAPG, alternatives, pros/cons, and when (not) to use it. **No single stack is declared "the only correct one"** — the right choice depends on team skills, existing infrastructure, and scale requirements.

## 9.1 Frontend

| Option | What/Why | Where Used in PAPG | When to Use | When Not To |
|---|---|---|---|---|
| **React** | A component-based JavaScript UI library; huge ecosystem | Merchant dashboard, checkout UI | Default choice for most teams given ecosystem size and hiring pool | If your team is already deeply invested in another framework with no strong reason to switch |
| **Next.js** | A React framework adding server-side rendering, routing, and API routes | Public-facing checkout pages (SSR improves load speed and SEO) | When you need fast initial page loads and some server-rendered pages | Purely internal dashboards where SSR/SEO benefits don't matter as much |
| **TypeScript** | JavaScript with static types **[TECHNICAL]** | Everywhere in the frontend (and increasingly backend too) | Almost always, in a financial product — type safety catches a large class of bugs before runtime | Very small, throwaway prototypes where the setup overhead isn't worth it |
| **State Management** (e.g., a library like Redux/Zustand, or React's built-in Context) | Keeps UI state (what's on screen, form data) predictable and centralized | Managing checkout flow state, dashboard filters | Once app state gets complex enough that prop-drilling becomes painful | Very simple pages where local component state is enough |
| **Design System** | A shared, consistent set of UI components and styles | Consistent look across dashboard, checkout, admin console | Any product with more than a couple of screens | — |

## 9.2 Backend

| Option | Strengths | Typical Fit |
|---|---|---|
| **Java + Spring Boot** | Mature, strongly typed, huge enterprise/fintech track record, strong transactional/ORM tooling | Large teams, regulated environments, long-lived systems where stability and hiring depth matter |
| **Node.js + TypeScript** | Fast to develop in, same language as frontend, huge package ecosystem | Teams wanting one language across the stack, I/O-heavy services |
| **Go** | Excellent performance, simple concurrency model, small memory footprint | High-throughput services (e.g., the core payment-processing hot path) where raw performance matters most |
| **Python** | Fast to write, huge ecosystem for data/ML | Fraud/risk scoring services, internal tooling, reporting — less commonly the core transactional payment engine due to typically lower raw throughput per instance |

**[DESIGN CHOICE]** A real PAPG can legitimately mix languages by service — e.g., Java/Spring Boot for the core ledger and payment engine (transactional strength), Go for a high-throughput webhook dispatcher, Python for a fraud-scoring service. This is normal in microservice architectures; it is not automatically "over-engineering" as long as each choice is deliberate.

## 9.3 API Layer

| Concept | Explanation |
|---|---|
| **REST** | The dominant API style for PAPG platforms — resources (`/payments`, `/refunds`) manipulated via standard HTTP verbs. Simple, cacheable, universally understood. |
| **GraphQL** | A query language letting clients request exactly the fields they need in one call. Useful for complex dashboards fetching many related entities at once; less common for the core payment-processing APIs themselves. |
| **Webhooks** | Outbound, server-to-server notifications (Part 7.7). |
| **API Gateway** | A single entry point that handles routing, authentication, and rate limiting before requests reach internal services **[TECHNICAL]**. |
| **Authentication** | API keys (simple, common for server-to-server merchant integration) or OAuth 2.0 (more complex, better for delegated/third-party access). |
| **Rate Limiting** | Capping how many requests a client can make in a time window, to protect the system from abuse or accidental overload. |
| **Idempotency** | Covered in depth in Part 5.5. |
| **Versioning** | Changing an API without breaking existing integrations — commonly via a version in the URL (`/v1/payments`) or a header. |
| **Request Validation** | Rejecting malformed requests (wrong types, missing required fields, invalid enum values) before they reach business logic. |
| **Response Standards** | Consistent success/error shapes across every endpoint, so client code can handle errors generically. |

## 9.4 Databases

| Concept | Explanation |
|---|---|
| **PostgreSQL / MySQL** | Relational databases with strong ACID guarantees **[TECHNICAL]** — the standard choice for the core transactional/ledger data in a payments system, because financial records need strict consistency. |
| **MongoDB** | A document database — flexible schema, good for less strictly structured data (e.g., raw webhook payload archives, logs), generally **not** the right primary store for the ledger itself, where strict relational integrity matters more than schema flexibility. |
| **Redis** | An in-memory key-value store — covered fully in 9.5 (Caching). |
| **Read Replicas** | Copies of the database used to serve read-heavy traffic (like reporting) without slowing down the primary write path. |
| **Sharding** | Splitting one large database across multiple physical databases (e.g., by merchant ID range) once a single database instance can no longer handle the load. |
| **Partitioning** | Splitting one large table into smaller physical pieces (e.g., transactions partitioned by month) for performance and easier archival, usually within a single database instance — a step before full sharding is needed. |
| **Indexing** | Data structures that let the database find rows quickly without scanning the entire table — essential on columns like transaction ID, merchant ID, and status. |
| **ACID** | **A**tomicity, **C**onsistency, **I**solation, **D**urability — the guarantee that a transaction either fully happens or doesn't happen at all, and that concurrent transactions don't corrupt each other **[TECHNICAL]**. |
| **Isolation Levels** | How strictly the database prevents concurrent transactions from seeing each other's uncommitted changes — payment ledgers typically need a stricter isolation level than a typical CRUD app, to avoid subtle race-condition bugs. |

**Why strong transactional guarantees matter here specifically:** if a ledger write and a payment-status update aren't part of the same atomic transaction, a crash between the two could leave the system in a state where money "moved" but the ledger doesn't show it, or vice versa. This is exactly the class of bug that turns into unexplainable financial discrepancies months later.

## 9.5 Caching

| Concept | Explanation |
|---|---|
| **Redis** | The standard in-memory cache/store for this domain **[INDUSTRY]**. |
| **Cache-Aside** | The application checks the cache first; on a miss, reads from the database and populates the cache. The most common pattern. |
| **Write-Through** | Writes go to the cache and the database together, keeping them always in sync at the cost of slightly slower writes. |
| **Write-Behind** | Writes go to the cache immediately and to the database asynchronously later — faster, but risks data loss if the cache fails before the write reaches the database; rarely appropriate for financial data. |
| **TTL** | Time-To-Live — how long a cached value is considered valid before it must be refreshed. |
| **Cache Invalidation** | Explicitly removing/updating a cached value when the underlying data changes (e.g., a merchant's fee configuration is updated). |
| **Distributed Locks** | Using Redis (or similar) to ensure only one process across a whole cluster performs a given critical operation at a time (Part 5.5). |
| **What Should NOT Be Cached** | The current, authoritative status of a payment mid-flight. Caching a stale "PENDING" when the real status has already resolved to "SUCCESS" is a dangerous class of bug — always read the source of truth for anything about to trigger a financial action. |

## 9.6 Messaging & Event-Driven Architecture

| Concept | Explanation |
|---|---|
| **Kafka** | A high-throughput distributed event log **[TECHNICAL]** — well suited to PAPG's need for durable, replayable event streams (e.g., every payment state change as an event other services can consume). |
| **RabbitMQ** | A more traditional message broker, strong at complex routing patterns, often simpler to operate at moderate scale than Kafka. |
| **Pub/Sub** | The general pattern: publishers emit events without knowing who's listening; subscribers consume what they care about. |
| **Consumer Groups** | Multiple instances of a service sharing the work of consuming a stream, each message processed by only one instance in the group. |
| **Partitions** | How a topic/stream is split for parallelism — messages with the same key (e.g., the same transaction ID) typically go to the same partition to preserve their relative order. |
| **Ordering** | Guaranteed only *within* a partition, not globally across an entire topic — a design detail that matters a lot for transaction event streams. |
| **At-Least-Once Delivery** | The realistic guarantee most systems provide — a message might be delivered more than once, so consumers must be idempotent (Part 5.5) rather than assuming exactly-once. |
| **"Exactly-Once" Claims** | Some systems advertise exactly-once semantics, but in practice this usually means "effectively-once *if* your consumer logic is also idempotent" — never design as if duplicate delivery is impossible. |
| **Dead-Letter Queues** | A holding area for messages that repeatedly fail processing, so they're not lost and not endlessly retried in a tight loop, and can be manually investigated. |
| **Retry Queues** | A queue with a delay, used to retry failed processing after a backoff period rather than immediately. |

## 9.7 Load Balancing

| Concept | Explanation |
|---|---|
| **Layer 4** | Balances traffic based on network-level info (IP, port) — fast, less "aware" of the actual HTTP request. |
| **Layer 7** | Balances based on the actual HTTP request content (path, headers) — allows smarter routing (e.g., sending `/payments/*` to one service group and `/reports/*` to another). |
| **NGINX** | A widely used software load balancer / reverse proxy. |
| **Cloud Load Balancers** | Managed equivalents from AWS/Azure/GCP, removing the need to run and patch your own. |
| **Reverse Proxy** | Sits in front of your services, forwarding client requests to the right backend instance. |
| **Health Checks** | The load balancer periodically checks each instance is actually healthy before routing traffic to it, and stops routing to unhealthy ones. |
| **Sticky Sessions** | Routing a given client's requests to the same backend instance repeatedly — generally best avoided for a payment API, since it works against horizontal scalability; keep services **stateless** instead (below). |
| **Stateless Services** | Services that don't rely on any request "remembering" a specific server instance — all needed state lives in the shared database/cache, so any instance can handle any request. This is what makes horizontal scaling and failover actually work cleanly. |
| **Failover** | Automatically routing around a failed instance/region. |

## 9.8 Server / Infrastructure

| Concept | Explanation |
|---|---|
| **Linux** | The near-universal OS for backend infrastructure. |
| **Virtual Machines** | Full, isolated virtual computers running on shared physical hardware. |
| **Containers (Docker)** | A lighter-weight way to package an application with everything it needs to run, consistently, anywhere **[TECHNICAL]**. |
| **Kubernetes** | An orchestration system that runs, scales, and self-heals containerized services across a cluster of machines. |
| **Autoscaling** | Automatically adding/removing service instances based on load. |
| **Service Discovery** | How services find each other's network addresses dynamically, since containers/instances come and go. |
| **Ingress** | The entry point that routes external traffic into a Kubernetes cluster. |
| **DNS** | Translates domain names to IP addresses. |
| **CDN** | A geographically distributed cache for static content (checkout page assets, logos) — reduces latency for users far from your primary servers. |
| **Object Storage** | Storage for files (documents, reports, logs) not suited to a relational database — e.g., AWS S3-style storage. |

## 9.9 Cloud (AWS / Azure / GCP — Equivalent Concepts)

| Concept | AWS | Azure | GCP |
|---|---|---|---|
| Compute (VMs) | EC2 | Virtual Machines | Compute Engine |
| Managed Kubernetes | EKS | AKS | GKE |
| Managed Relational DB | RDS | Azure SQL / Azure DB for PostgreSQL | Cloud SQL |
| Managed Redis | ElastiCache | Azure Cache for Redis | Memorystore |
| Load Balancer | ELB/ALB | Azure Load Balancer | Cloud Load Balancing |
| Object Storage | S3 | Blob Storage | Cloud Storage |
| Secrets Management | Secrets Manager | Key Vault | Secret Manager |
| Messaging | SQS / MSK (Kafka) | Service Bus / Event Hubs | Pub/Sub |
| Monitoring | CloudWatch | Azure Monitor | Cloud Monitoring |

**[DESIGN CHOICE]** No cloud provider is objectively "correct" for every team — the right choice usually comes down to existing team expertise, pricing negotiated at your organization's scale, and specific managed-service maturity you need.

**Data residency is not optional for any of the above [REGULATORY — verify current text directly at rbi.org.in before citing]:** RBI's Storage of Payment System Data requirements (in force since 2018) mandate that the *entire* data relating to a payment system — end-to-end transaction details, payment-sensitive data, payment credentials, and the data within payment messages — be stored only on systems located in India, for every authorized Payment System Operator. This applies regardless of which row of the table above you pick: choosing "AWS" or "GCP" is not itself compliant or non-compliant, but choosing a *region outside India* to host any of this data is a direct violation, independent of which cloud provider it is. A PAPG's infrastructure-as-code (Part 10.2) should make the India-region constraint structural — e.g., enforced at the Terraform/account-policy level — rather than a convention individual engineers are trusted to remember.

---

# PART 10 — Complete DevOps Architecture

## 10.1 The Full Pipeline

```text
Developer
   ↓
Git (feature branch)
   ↓
Pull Request (code review)
   ↓
CI Pipeline triggers
   ↓
Build
   ↓
Unit Tests
   ↓
API Tests
   ↓
Security Scan (dependency + static analysis)
   ↓
Docker Image built
   ↓
Container Registry (image stored)
   ↓
Deployment triggered
   ↓
Kubernetes / VM (rolled out)
   ↓
Load Balancer (traffic gradually shifted)
   ↓
Production
```

**The "Security Scan" step above, expanded — this is where DevSecOps actually lives, not as one generic box:**

```mermaid
flowchart TD
    PR[Pull Request] --> CR[Code Review]
    CR --> UT[Unit Tests]
    UT --> SAST["SAST<br/>(static code analysis)"]
    SAST --> DEP["Dependency Scan<br/>(known-vulnerable packages)"]
    DEP --> SEC["Secret Scan<br/>(no keys/passwords committed)"]
    SEC --> Build[Build]
    Build --> IMG["Container Scan<br/>(image vulnerabilities)"]
    IMG --> IT[Integration Tests]
    IT --> Deploy[Deploy]
    Deploy --> Smoke["Smoke Tests"]
    Smoke --> Monitor[Monitoring]
    Monitor -->|regression detected| Rollback["Rollback<br/>(Part 10.2's Blue-Green/Canary)"]
```

<div class="diagram-legend">Each scan type catches a different class of problem a single "security scan" label would hide: SAST catches code-level flaws before anything runs; a dependency scan catches vulnerabilities you didn't write but pulled in; a secret scan catches committed credentials specifically (a different failure mode from either); a container scan catches vulnerabilities in the base image and OS packages, which neither of the above two touch.</div>

## 10.2 Every Component, Explained

| Component | Purpose |
|---|---|
| **Git / GitHub / GitLab** | Version control — every change is tracked, reviewable, and revertible. |
| **Jenkins / GitHub Actions** | CI/CD automation tools that run the pipeline above automatically on each code change. |
| **Docker** | Packages the application into a portable, consistent image. |
| **Kubernetes** | Runs and manages containers in production. |
| **Helm** | A packaging tool for Kubernetes configurations, making complex deployments reusable and versioned. |
| **Terraform** | Infrastructure-as-code — defines cloud infrastructure (servers, databases, networking) in version-controlled files instead of manual console clicks. |
| **Secrets Management** | Storing API keys, database passwords, and encryption keys securely (never in source code) — using a dedicated secrets service (Part 9.9). |
| **Environment Management** | Keeping dev, staging, and production configurations cleanly separated. |
| **Blue-Green Deployment** | Running two identical production environments; traffic switches entirely from the old ("blue") to the new ("green") version at once, allowing instant rollback by switching back. |
| **Canary Deployment** | Rolling out a new version to a small percentage of traffic first, watching for problems, then gradually increasing — safer than an all-at-once switch for high-stakes systems like payments. |
| **Rollback** | The ability to quickly revert to the previous known-good version if something goes wrong after deployment. |

**[INDUSTRY]** For a payments system specifically, canary deployment is generally preferred over an instant full cutover, because it limits the "blast radius" of any bug that slips through testing to a small fraction of real transactions rather than all of them.

---

# PART 11 — QA / SDET Master Strategy

## 11.1 The Full Testing Pyramid for a PAPG

```mermaid
flowchart TD
    U["Unit Tests<br/>most numerous, fastest, cheapest"]
    A["API / Integration Tests"]
    C["Contract Tests"]
    E["End-to-End Tests"]
    P["Performance / Security / Resilience<br/>fewest, slowest, most expensive"]
    U --> A --> C --> E --> P
```

<div class="diagram-legend">Volume and speed run in opposite directions: unit tests are cheap enough to run thousands of times a day; the top layer (chaos/load/security testing) is expensive enough to run far less often. A PAPG-specific layer sits *around* this whole pyramid, not inside any one level of it — idempotency, webhook, reconciliation, settlement, and refund/reversal/chargeback testing (Part 25) all cut across every layer above rather than belonging to just one.</div>

| Layer | What It Covers | Example |
|---|---|---|
| **Unit Testing** | Individual functions/classes in isolation | Fee calculation logic given a specific merchant rate |
| **API Testing** | Each API endpoint's contract, in isolation from the UI | `POST /payments` with valid/invalid payloads |
| **Integration Testing** | Multiple internal components working together, often with mocked external dependencies | Payment service + Ledger service + a mocked bank adapter |
| **Contract Testing** | Verifying a service's API actually matches what its consumers expect, catching breaking changes early | Merchant-facing API matches its published OpenAPI spec |
| **UI Testing** | The actual checkout/dashboard experience | Completing a checkout flow in a real browser |
| **End-to-End (E2E) Testing** | The full real chain, ideally against real (sandboxed) bank/network test environments | A full UPI payment from checkout click to webhook receipt |
| **Database Testing** | Verifying data actually lands correctly, including edge cases like precision and constraints | Confirming amounts are stored as exact integers, never floats |
| **Webhook Testing** | Delivery, retries, signature verification, deduplication | Simulating a merchant endpoint returning `500` and confirming retry behavior |
| **Negative Testing** | Deliberately invalid inputs and states | Negative amounts, missing fields, illegal state transitions |
| **Security Testing** | Vulnerability classes specific to this domain (Part 12) | Attempting SQL injection on a search field, replaying an old webhook signature |
| **Performance Testing** | Load, stress, spike, soak (Part 14) | Sustained 1,000 TPS for an hour |
| **Reliability Testing** | Chaos scenarios (Part 8, Part 16) | Killing a dependency mid-transaction |
| **Reconciliation Testing** | Verifying the reconciliation engine actually catches mismatches | Injecting a deliberately mismatched settlement file |
| **Settlement Testing** | Verifying payout math and timing | Confirming net settlement equals gross minus fees, exactly |
| **Ledger Testing** | Verifying the ledger always balances | Confirming sum(debits) == sum(credits) after any test scenario |
| **Mobile Testing** | Checkout experience on real/representative mobile devices | Small screens, slower networks, app-to-app UPI redirects |
| **Cross-Browser Testing** | Checkout consistency across browsers | Safari, Chrome, Firefox, Edge |

## 11.2 Automation Framework Design

**Recommended generic project structure (illustrative — adapt to your chosen stack):**

```text
papg-automation/
├── api-tests/
│   ├── payments/
│   ├── refunds/
│   ├── webhooks/
│   └── merchants/
├── ui-tests/
│   ├── checkout/
│   └── dashboard/
├── fixtures/            # Reusable test data setup/teardown
├── page-objects/        # UI test abstractions (Page Object Model)
├── api-clients/         # Reusable, typed API request wrappers
├── test-data/           # Static and generated test data
├── utils/                # Shared helpers (auth, assertions, retries)
├── config/                # Environment-specific configuration
└── reports/                # Generated test output
```

| Tool | Typical Role |
|---|---|
| **Playwright / Selenium** | Browser/UI automation |
| **REST Assured / Postman (or Playwright's own API testing)** | API automation |
| **Page Object Model** | A design pattern isolating UI structure from test logic, so a UI change only requires updating one place |
| **Allure** | Rich, shareable test reporting |
| **CI/CD Integration** | Running the automation suite automatically on every pull request and before every deployment |
| **Test Environment Management** | Keeping test data and environment state clean and repeatable between runs — a common source of flaky tests when neglected |

**Idempotency and retry testing specifically:** every payment-related test suite should include explicit tests that (a) send the same idempotency key twice and confirm one result, (b) simulate a timeout and confirm the correct `PENDING` handling, and (c) simulate duplicate webhook delivery and confirm no double-processing — these are the tests most teams forget, and exactly the ones that catch the bugs described in Part 8.

---

# PART 12 — Security

## 12.1 Core Areas

**Security as layers, before the concept-by-concept table below:** no single control is "the security" — a PAPG's defenses are layered, so a failure at any one layer doesn't expose everything behind it.

```mermaid
flowchart TD
    A[Internet] --> B["WAF / DDoS Protection"]
    B --> C["API Gateway<br/>(rate limiting, Part 9.3)"]
    C --> D["Authentication / Authorization<br/>(RBAC, Part 7.3)"]
    D --> E["Application Security<br/>(input validation, injection defenses)"]
    E --> F["Encryption<br/>(TLS in transit)"]
    F --> G["Secrets / KMS / HSM"]
    G --> H["Database<br/>(encryption at rest)"]
    H --> I["Audit / Monitoring<br/>(Part 13.2, immutable logs)"]
```

<div class="diagram-legend">Each layer assumes the ones before it can fail — that's the point of defense-in-depth. A WAF stopping most junk traffic doesn't mean the API Gateway can skip its own auth checks; a passed auth check doesn't mean application code can skip input validation.</div>

| Area | Explanation |
|---|---|
| **OWASP** | The Open Web Application Security Project — publishes the widely referenced "OWASP Top 10" list of the most common web application vulnerability classes **[INDUSTRY]**. A useful baseline checklist, not a complete security program on its own. |
| **Authentication** | Confirming *who* is making a request (login, API keys, tokens). |
| **Authorization / RBAC** | Confirming *what* an authenticated identity is allowed to do (Part 7.3). |
| **MFA** | Multi-Factor Authentication — requiring a second proof of identity beyond a password, especially for high-privilege accounts. |
| **OAuth 2.0** | A standard protocol for delegated authorization **[TECHNICAL]** — e.g., letting a third-party app act on a merchant's behalf without sharing the merchant's actual password. |
| **JWT** | JSON Web Token — a compact, signed token format commonly used to carry authentication/authorization claims between services **[TECHNICAL]**. |
| **TLS** | Transport Layer Security — encrypts data in transit between client and server; a PAPG should enforce this on every connection, no exceptions **[TECHNICAL]**. |
| **Encryption at Rest** | Encrypting sensitive stored data (databases, backups, file storage) so a raw storage breach doesn't directly expose readable sensitive data. |
| **Secrets Management** | Never storing API keys/passwords in source code; using a dedicated secrets service (Part 9.9) with tightly scoped access. |
| **Tokenization** | Replacing sensitive data (like a full card number) with a non-sensitive substitute token that's meaningless outside the system that issued it — the actual card data is stored once, in a highly restricted vault, and everywhere else in the system only the token is used **[INDUSTRY]**. |
| **CoFT (Card-on-File Tokenisation)** | India's concrete, *mandatory* application of the tokenization principle above, not just a best practice **[REGULATORY — RBI mandate; verify current text directly at rbi.org.in before citing]**. Since 1 October 2022, no entity in the card transaction chain other than the card issuer or the card network itself is permitted to store the actual card number, CVV, or expiry date for future/recurring use. A "save this card for next time" checkout feature can only be built on top of a token issued by the card network — a PAPG or merchant that stored raw card data for this purpose before the deadline was required to purge it. |
| **PCI DSS** | Payment Card Industry Data Security Standard — a set of security requirements for any system that handles card data **[REGULATORY/INDUSTRY STANDARD — verify current version and applicable requirements directly against the official PCI SSC documentation]**. Tokenization (above) is one of the most effective ways to reduce how much of your own infrastructure falls under strict PCI DSS scope in the first place. |
| **Input Validation** | Rejecting malformed or unexpected input before it reaches business logic — the first line of defense against several attack classes below. |
| **SQL Injection** | An attack where malicious input is crafted to manipulate a database query **[TECHNICAL]**. Prevented by using parameterized queries/prepared statements, never string-concatenated SQL. |
| **XSS (Cross-Site Scripting)** | An attack where malicious script is injected into a page viewed by other users **[TECHNICAL]**. Prevented by properly escaping/encoding any user-supplied content rendered in a UI. |
| **CSRF (Cross-Site Request Forgery)** | Tricking a logged-in user's browser into making an unwanted request **[TECHNICAL]**. Prevented with anti-CSRF tokens and proper `SameSite` cookie settings. |
| **SSRF (Server-Side Request Forgery)** | Tricking a server into making requests to internal/unintended destinations on the attacker's behalf **[TECHNICAL]**. Prevented by strictly validating and allow-listing any server-side outbound request destinations. |
| **Rate Limiting** | Capping request volume per client to blunt brute-force and abuse attempts (Part 9.3). |
| **Fraud Prevention** | Covered fully in Part 7.11. |
| **Audit Logs** | Covered in Part 7.14 — every sensitive action recorded immutably. |
| **Secure Webhooks** | Signing every outbound webhook (Part 7.7) so receivers can verify authenticity, and using HTTPS-only delivery. |
| **Replay Attack Prevention** | Ensuring a captured, valid request/signature can't simply be resent later to trigger the same action again — typically solved with timestamps + nonces/idempotency keys that are checked and rejected once already used. |

## 12.2 Why This Domain Demands More Than "Standard" Web Security

A typical e-commerce catalog app leaking data is bad. A PAPG platform has an additional category of risk: **direct, automatable financial loss.** A missed idempotency check isn't just a bug — it's a double charge. A missed authorization check isn't just a data leak — it's an unauthorized refund. This is why security in this guide isn't a separate "add-on" section; it's referenced throughout Parts 4, 5, 7, and 8 as well.

## 12.3 The DPDP Act: India's Data-Privacy Law, Distinct From RBI's Rules

Everything in 12.1 is about keeping data *secure* — encrypted, access-controlled, tokenized. **The DPDP Act (Digital Personal Data Protection Act, 2023) is a separate legal regime about what you're *allowed to do* with personal data in the first place**, and a PAPG handles a lot of personal data beyond just card numbers: names, phone numbers, addresses, KYC documents, transaction history **[REGULATORY — verify current text and effective dates directly at meity.gov.in before citing, as this framework's compliance timeline is still phasing in]**.

| Concept | What It Means for a PAPG |
|---|---|
| **Data Fiduciary** | Any entity that decides *why* and *how* personal data is processed — a PAPG collecting customer/merchant personal data is a Data Fiduciary, not a passive processor, for the data it controls. |
| **Data Principal** | The individual the data is about — a customer, a merchant's beneficial owner, an end user. |
| **Consent + Notice** | Personal data collected on the basis of consent requires a plain-language notice at the point of collection, explaining what's collected, why, and how the person can exercise their rights — a formal requirement, not just a "good UX" nicety. |
| **Purpose Limitation** | Data collected for one stated purpose (e.g., KYC verification) shouldn't be silently repurposed for another (e.g., marketing) without fresh consent. |
| **Data Principal Rights** | Access, correction, and erasure of their own data — a PAPG's architecture needs an actual mechanism to fulfill these requests, not just a policy document promising them. |
| **Breach Notification** | A personal data breach must be reported to the Data Protection Board of India, and affected individuals notified — with a defined notification window and real penalties attached (reported as high as ₹250 crore per breach in the Act's tiered penalty structure). |

**Current status as of this guide's writing [REGULATORY — verify the live compliance timeline before treating any date here as still accurate]:** the Data Protection Board became operational once the DPDP Rules were notified, but the Act's own phase-in design means the substantive day-to-day obligations (consent flows, breach-reporting windows, data-principal-rights fulfillment) reach full compliance-enforceable status on a later date than the Board's own creation — **a PAPG should not assume "the Board exists" means "we're already fully in scope," nor assume the reverse** ("it's not fully in force yet" is not the same as "we can ignore it while building"). Treat this as an active compliance program to build now, timed against the actual phase-in schedule you verify directly.

**How this differs from RBI's own data rules (Part 9.9):** RBI's data-localization requirement is about *where* payment data physically sits. DPDP is about *what you're allowed to do* with personal data regardless of where it sits. A PAPG needs to satisfy both, and they are not substitutes for each other — being fully RBI-compliant on storage location says nothing about whether your consent flow or breach-notification process satisfies DPDP.

---

# PART 13 — Reliability, High Availability & Observability

## 13.1 Reliability & High Availability Concepts

| Concept | Explanation |
|---|---|
| **Redundancy** | Running multiple instances of every critical component so no single failure takes down the system. |
| **Failover** | Automatically switching to a healthy redundant instance/region when the primary fails. |
| **Health Checks** | Continuous automated checks confirming a service instance is actually working, not just running. |
| **Circuit Breaker** | A pattern that stops calling a failing dependency after a threshold of failures, failing fast instead of piling up slow/hanging requests, and periodically testing if the dependency has recovered **[TECHNICAL]**. |
| **Retry (with Exponential Backoff)** | Retrying a failed operation, waiting progressively longer between attempts, to avoid hammering an already-struggling dependency. |
| **Timeout** | A hard limit on how long to wait for a response before giving up and handling it as a failure/pending case. |
| **Bulkhead** | Isolating resources (e.g., separate connection pools per dependency) so one failing dependency can't exhaust resources needed by unrelated healthy operations. |
| **Graceful Degradation** | Continuing to serve core functionality even when a non-critical dependency is down (e.g., payments still work even if the analytics/reporting service is unavailable). |
| **Multi-AZ** | Running infrastructure across multiple physically separate data centers within one region, so a single data center outage doesn't cause a full outage. |
| **Multi-Region** | Running infrastructure across geographically distant regions, protecting against a region-wide event. |
| **Disaster Recovery (DR)** | The overall plan and systems for recovering from a major failure. |
| **Backup / Restore** | Regularly saved copies of critical data, and a tested process to actually restore from them. |
| **RPO (Recovery Point Objective)** | How much data loss (measured in time) is acceptable in a disaster — e.g., "at most 5 minutes of transactions." |
| **RTO (Recovery Time Objective)** | How long the system is allowed to be down before it must be restored. |

**Realistic PAPG failure scenario applying these concepts:** the primary database region goes fully offline. A well-designed system fails over to a standby in a different region within its defined RTO, with data loss bounded by its defined RPO — and this entire sequence should be something the team has actually tested, not just documented on paper.

**This isn't optional engineering nicety for a PA specifically [REGULATORY — verify current text directly at rbi.org.in before citing]:** business continuity planning and disaster recovery are explicit obligations under the RBI Payment Aggregator framework (Part 3.2, Part 30's matrix), not just good practice — an authorized PA is expected to maintain a board-approved BCP/DR policy and undergo periodic information-systems/cybersecurity audits, with results reportable to RBI. A PAPG's DR posture is therefore something an auditor can ask to see documented evidence of, not just something an SRE team privately maintains for its own operational comfort.

**A separate, harder deadline sits on top of all this: CERT-In's 6-hour incident reporting mandate [REGULATORY — verify current text directly at cert-in.org.in before citing]:** issued under Section 70B of the Information Technology Act, 2000, CERT-In's directions require reporting certain categories of cybersecurity incidents **within 6 hours of noticing them** — not 6 business hours, and not "once the postmortem is done." The reportable-incident list explicitly includes incidents affecting digital payment systems, so this applies directly to a PAPG, separate from and in addition to any RBI-specific incident reporting. Practically, this means a PAPG's incident-response runbook (Part 13.2's observability feeds directly into this) needs a pre-built path to *file* a CERT-In report within the window — realizing at hour 5 that "we should probably tell someone" with no prepared process is itself a failure mode. Non-compliance carries real penalties (reported as up to one year's imprisonment and/or a ₹1 crore fine under Section 70B(7)), independent of any RBI action on the same incident.

## 13.2 Observability: How You Actually Know the System Is Healthy

Reliability engineering (13.1) is about *what the system should do* when something fails. Observability is a different, equally essential question: **how do the humans running the system actually find out something is wrong, and figure out why, fast enough to matter?** A perfectly resilient system nobody can see into is still operationally dangerous — a slow leak or a creeping error rate can go unnoticed for days without it.

| Concept | Explanation |
|---|---|
| **Logs** | Timestamped, structured records of discrete events ("payment `pay_x9y8z7` transitioned INITIATED → SUCCESS"). The most granular signal, and usually the first place an engineer looks when investigating one specific transaction. |
| **Metrics** | Numeric measurements aggregated over time (requests/sec, P99 latency, error rate, queue depth). Cheap to store and graph over long periods — the right tool for "is this normal?" questions, not "what exactly happened to this one transaction?" questions. |
| **Traces** | The path a single request took across multiple services, with timing for each hop **[TECHNICAL]**. Essential in a microservices architecture (Part 9.8) where one customer-facing request might touch five internal services — a trace shows you which one was actually slow. |
| **Alerts** | Automated notifications triggered when a metric crosses a defined threshold (e.g., error rate > 1% for 5 minutes) — the mechanism that turns "the dashboard would have shown this" into "someone got paged." |
| **Dashboards** | Curated visual views of key metrics, built for humans to scan quickly during an incident or a routine health check. |
| **Correlation ID** | A unique identifier generated at the start of a request and passed through every service and log line it touches, so an engineer can pull every log line related to one specific customer request across the entire system, instantly. |
| **Transaction ID** | The payment-domain-specific version of a correlation ID — every log line, event, and ledger entry related to one payment should be searchable by its `payment_id`, end to end. |
| **Distributed Tracing** | The practice of actually collecting and visualizing traces (above) across a whole system, usually via a shared tracing standard **[TECHNICAL]** so every service, regardless of which team wrote it, participates in the same trace. |

**Representative tooling [INDUSTRY — reasonable common choices, not the only valid ones]:** Prometheus (metrics collection) + Grafana (dashboards/alerting) is an extremely common open-source pairing; OpenTelemetry is the current, vendor-neutral standard for generating traces and metrics in application code; the ELK stack (Elasticsearch, Logstash, Kibana) or OpenSearch are common choices for searchable log aggregation; every major cloud provider also offers an integrated, managed equivalent (Part 9.9).

**What specifically to monitor in a PAPG (not just "monitor everything"):**
- Payment success/failure/pending rate, broken down **by payment method** — a UPI-specific outage looks completely different from a card-specific one, and an aggregate "success rate" metric can hide either.
- P50/P95/P99 latency for payment initiation and for each bank/network adapter individually (Part 14) — a single slow adapter should be visible on its own, not averaged away.
- Webhook delivery success rate and retry queue depth (Part 7.7) — a growing retry queue is an early warning a merchant integration (or the dispatcher itself) is unhealthy.
- Reconciliation mismatch count per run (Part 15) — a sudden spike here is one of the highest-signal indicators something upstream is silently wrong.
- Ledger balance invariant (`sum(debits) == sum(credits)`, Part 21) — ideally checked continuously, not only during a manual audit.

---

# PART 14 — Performance Engineering

## 14.1 Key Metrics

| Metric | Meaning |
|---|---|
| **TPS** | Transactions Per Second — the core payments-domain throughput metric. |
| **RPS** | Requests Per Second — broader, covers all API traffic, not just completed transactions. |
| **Latency** | How long a single request takes. |
| **P50 / P90 / P95 / P99** | Percentile latency — P99 means "99% of requests were faster than this value." **P99 matters more than average latency** in payments, because it represents your worst realistic customer experience, not your typical one. |
| **Throughput** | Total volume of work processed over time. |
| **Concurrency** | How many requests are being handled simultaneously. |
| **Connection Pools** | A managed, reusable set of database/network connections, avoiding the overhead of creating a new connection per request. |
| **Queue Depth** | How many items are waiting to be processed — a growing queue depth is an early warning sign of a system falling behind. |
| **Backpressure** | Deliberately slowing down or rejecting new work when the system is overloaded, rather than accepting more than it can handle and collapsing. |

## 14.2 Types of Performance Tests

| Test Type | Purpose |
|---|---|
| **Load Test** | Confirm the system handles its *expected* normal traffic correctly. |
| **Stress Test** | Push well beyond expected traffic to find the actual breaking point. |
| **Spike Test** | Sudden, sharp traffic increase (e.g., a flash sale) — tests how gracefully the system absorbs it. |
| **Soak Test** | Sustained load over a long period (hours), catching issues that only appear over time — memory leaks, slow connection-pool exhaustion. |
| **Capacity Test** | Determines the maximum sustainable throughput before performance degrades unacceptably. |

## 14.3 Answering the Real Questions

> **"Can this PAPG process 100 TPS?"**
Run a load test at 100 TPS sustained for a meaningful duration (not just a few seconds) and measure whether P95/P99 latency and error rate stay within your defined targets throughout.

> **"What happens at 500 TPS?"**
Run a stress test ramping toward 500 TPS. Watch which component degrades first (database connection pool exhaustion? a specific downstream bank adapter? CPU on a particular service?) — that component is your actual current bottleneck, not a guess.

> **"How do we identify the bottleneck?"**
Combine load testing with observability (Part 17): correlate the exact moment latency/errors spike with CPU, memory, database query time, queue depth, and connection pool usage on each individual service, to pinpoint which one saturates first.

**[INDUSTRY]** JMeter is a long-standing, widely used open-source tool for this kind of load testing; k6 and Locust are common modern alternatives, particularly popular with teams that prefer writing test scenarios as code.

---

# PART 15 — Reconciliation

## 15.1 The Flow

```text
Internal Transaction Records
        ↓
Bank / PSP's Own Transaction Records
        ↓
Settlement File (from the bank/network)
        ↓
Matching Engine (compares both sides)
        ↓
   ┌────┴────┐
   ▼         ▼
Matched   Mismatch
              ↓
        Investigation
              ↓
         Resolution
```

<div class="diagram-block">
  <img src="assets/images/settlement_and_3way_recon_animated.svg" alt="Animated three-way settlement and reconciliation diagram" loading="lazy">
  <p class="diagram-caption">The three-way match between internal records, the bank's file, and the actual settlement payout, animated.</p>
</div>

## 15.2 Reconciliation Types

| Type | Explanation |
|---|---|
| **Same-Day Reconciliation** | Comparing records for transactions completed that same day, where the rail supports near-real-time settlement data. |
| **T+1 Reconciliation** | Comparing against a settlement file the bank provides the next business day — common for card and NEFT-based flows. |
| **File-Based Reconciliation** | The bank periodically sends a batch file (CSV/fixed-width/etc.) that's parsed and compared. |
| **API-Based Reconciliation** | Querying the bank/network's API directly for transaction status, rather than waiting for a batch file. |

## 15.3 Mismatch Categories

| Mismatch Type | What It Means |
|---|---|
| **Transaction Mismatch** | A transaction exists on one side but not the other entirely. |
| **Amount Mismatch** | The same transaction ID shows a different amount on each side. |
| **Status Mismatch** | Internal records say `SUCCESS`, the bank's file says failed, or vice versa. |
| **Missing Transaction** | The bank shows a transaction the internal system has no record of at all — a serious flag, potentially indicating a lost webhook (Part 8, scenario 7). |
| **Duplicate Transaction** | The same transaction appears to have been recorded/settled more than once. |
| **Settlement Mismatch** | The amount actually paid out doesn't match what was expected based on internal calculations. |
| **Refund Mismatch** | Internal records show a refund as processed, but the bank's file shows the money never actually left (or vice versa) — easy to miss because it hides inside a transaction that otherwise "looks" reconciled on the original payment. |
| **Fee Mismatch** | The MDR/fee actually deducted by the bank/network doesn't match what the PAPG's own fee-calculation logic (Part 16) expected — usually the first sign of a stale or incorrectly configured merchant fee rate. |
| **GST Mismatch** | The tax amount charged on the PA's own fee doesn't match what was actually invoiced/remitted — a narrower, finance-specific case of a fee mismatch, but tracked separately since it has its own compliance and filing consequences distinct from the underlying MDR itself. |

Every mismatch category above should have an automated detection rule and a defined resolution owner (usually a Finance Operations role) — an unreconciled mismatch left unresolved is, in effect, unexplained money. Note that **Refund, Fee, and GST mismatches specifically require reconciling against the *settlement* file, not just the original transaction file** — a payment can reconcile perfectly at the transaction level while still hiding a mismatch in what was actually deducted or paid out downstream, which is exactly why these three are tracked as distinct categories rather than folded into "Settlement Mismatch" generically.

---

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

# PART 17 — ISO 20022

## 17.1 What It Is and Why It Exists

**ISO 20022** is an international standard for financial messaging **[REGULATORY/INDUSTRY STANDARD — maintained by the International Organization for Standardization; verify current scope at iso20022.org]**. Before standards like this existed, every bank and network had its own proprietary message formats, making cross-border and cross-network communication difficult. ISO 20022 defines a common, structured way to describe financial messages — who's paying whom, how much, in what currency, with what reference — so different systems can understand each other.

## 17.2 Message Structure Basics

ISO 20022 messages are typically structured XML (though JSON representations exist in some modern implementations) with a **Business Application Header** (routing/sender/receiver metadata) plus a body describing the actual business content.

| Message Family | Prefix | Used For |
|---|---|---|
| `pain` | Payment Initiation | Customer-to-bank payment instructions |
| `pacs` | Payment Clearing and Settlement | Bank-to-bank payment messages |
| `camt` | Cash Management | Account statements, balance reporting |

**Important distinction:** ISO 20022 is a *message format standard*, not a payment network itself and not a regulatory body. A payment rail (like RTGS) might *use* ISO 20022-formatted messages internally, but ISO 20022 itself doesn't move money or make rules about who's allowed to move it — that's the role of the network operator (like NPCI or RBI) and the regulator (RBI), respectively. Don't conflate the three.

## 17.3 Why a PAPG Engineer Should Care

If your platform integrates with banking rails that use ISO 20022 formatting internally, correctly parsing and generating these structured messages (with fields like transaction reference, end-to-end ID, and remittance information) becomes part of your bank-integration adapter layer (Part 9.2's "Bank Adapter" concept) — getting field mappings wrong here is a common source of reconciliation mismatches (Part 15).

## 17.4 ISO 20022 in India, Concretely

Two separate migration stories exist side by side in India, and they're easy to conflate **[REGULATORY — verify current status directly against RBI's published circulars before citing]**:

- **RTGS (high-value transfers):** already ISO 20022-compliant since its October 2013 system upgrade. This is not a pending change — it's been the production messaging format for India's large-value, real-time interbank settlement rail for over a decade.
- **NEFT and other retail-facing payment systems:** RBI has directed a broader migration of its own operated payment systems to ISO 20022 formatting, on a timeline running through 2025. A rail moving from a proprietary fixed-format message to ISO 20022 gains the same things RTGS already has: structured party fields, a proper end-to-end reference ID, and richer remittance information instead of one flat free-text narration field.

**Practical implication for a bank-adapter layer (Part 9.2):** design the internal payment/settlement data model to hold structured fields — debtor, creditor, end-to-end ID, remittance information — generously from day one, rather than a single flat `narration` string. It's far cheaper to leave a structured field mostly unused today than to retrofit one later after a bank integration you depend on switches its underlying message format.

## 17.5 ISO 8583: The Standard Still Behind Most Card Authorizations

Parts 17.1–17.4 covered ISO 20022, the modern messaging standard bank transfers are migrating toward. Card transactions largely still run on a different, older standard: **ISO 8583** **[TECHNICAL/INDUSTRY — verify current usage directly against the relevant card network's own current technical documentation before citing]**.

| | ISO 8583 | ISO 20022 |
|---|---|---|
| **Scope** | Card-based transaction authorization specifically | A universal standard spanning payments, securities, trade finance, FX, and more |
| **Format** | A compact, bitmap-based binary/fixed-position format — a bitmap header signals which data elements are present, and each element sits at a defined position | Structured XML (or JSON in some modern implementations), self-describing rather than position-dependent |
| **Where it's used in a PAPG's world today** | The authorization rail underneath most live card transactions — a card network's core switch still speaks 8583 even where that same network also offers newer ISO 20022-based APIs for other purposes | Increasingly used for bank-to-bank rails (RTGS since 2013; NEFT migrating) and offered by some networks for newer, non-authorization use cases |
| **Migration status** | No country has mandated a full card-authorization migration to ISO 20022; card networks have publicly favored a market-driven pace over a forced cutover | The clear direction for RBI-operated bank rails specifically, per RBI's own stated migration position (17.4) |

**Practical implication:** a PAPG's card adapter (Part 9.2) and its bank-transfer adapters are very likely integrating against two structurally different message formats even within the same platform. Don't assume one shared "payment message" parsing layer can cleanly serve both without an explicit translation step at the boundary — a field that's a fixed-position bitmap entry on the card side has no natural equivalent shape on the XML/structured bank-transfer side.

---

# PART 18 — API Design

## 18.1 Example Endpoint Set [ILLUSTRATIVE — generic, fictional API design for learning purposes]

```text
POST   /v1/payments
GET    /v1/payments/{id}
GET    /v1/payments/{id}/status
POST   /v1/payments/{id}/refund
POST   /v1/webhooks
GET    /v1/settlements
GET    /v1/reconciliation
```

## 18.2 One Endpoint, Fully Specified

**`POST /v1/payments`**

*Purpose:* Initiate a new payment for an existing order.

*Request headers:*
```text
Authorization: Bearer <api_key>
Idempotency-Key: <client-generated unique string>
Content-Type: application/json
```

*Request body [ILLUSTRATIVE]:*
```json
{
  "order_id": "order_a1b2c3",
  "amount": 99900,
  "currency": "INR",
  "method": "upi",
  "vpa": "customer@examplebank"
}
```
*(Note: `amount` is in paise — the smallest currency unit — as an integer, never a decimal, per the paise-invariant rule introduced in Part 1.6 and expanded in Part 21.)*

*Success response (`201 Created`) [ILLUSTRATIVE]:*
```json
{
  "id": "pay_x9y8z7",
  "order_id": "order_a1b2c3",
  "status": "initiated",
  "amount": 99900,
  "currency": "INR",
  "method": "upi",
  "created_at": "2026-01-15T10:30:00Z"
}
```

*Validation error (`422 Unprocessable Entity`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "INVALID_AMOUNT",
    "description": "Amount must be a positive integer representing paise.",
    "field": "amount"
  }
}
```

*Idempotency behavior:* a repeat request with the same `Idempotency-Key` returns the original `201` response unchanged, rather than creating a second payment attempt.

*Retry behavior:* on a `5xx` response or a timeout, clients should retry with the **same** idempotency key, using exponential backoff.

*Security considerations:* the API key must be scoped to a specific merchant; raw card details (for the `card` method variant) should never appear in this request body directly in a well-designed system — instead, a client-side tokenization step (Part 12) exchanges card details for a token first.

## 18.3 Two More Endpoints, Fully Specified

**`POST /v1/payments/{id}/refund`**

*Purpose:* Refund all or part of a successful payment.

*Request headers:*
```text
Authorization: Bearer <api_key>
Idempotency-Key: <client-generated unique string>
Content-Type: application/json
```

*Request body [ILLUSTRATIVE]:*
```json
{
  "amount": 50000,
  "reason": "customer_return"
}
```
*(`amount` is optional — omitting it means "refund the full remaining refundable amount." When present, it must not exceed that remaining amount — see Part 7.6's refund-math rule.)*

*Success response (`201 Created`) [ILLUSTRATIVE]:*
```json
{
  "id": "rfnd_m4n5o6",
  "payment_id": "pay_x9y8z7",
  "amount": 50000,
  "status": "processing",
  "created_at": "2026-01-16T09:15:00Z"
}
```

*Validation error (`422 Unprocessable Entity`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "REFUND_EXCEEDS_REMAINING_AMOUNT",
    "description": "Refund amount exceeds the remaining refundable balance on this payment.",
    "field": "amount"
  }
}
```

*Conflict error, attempting to refund a payment that isn't yet SUCCESS (`409 Conflict`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "PAYMENT_NOT_REFUNDABLE",
    "description": "Only payments in SUCCESS or PARTIALLY_REFUNDED status can be refunded."
  }
}
```

*Idempotency, retry, and security notes:* identical pattern to `POST /v1/payments` above — same `Idempotency-Key` header contract, same "retry safely with the same key" behavior, same rule that the API key must be scoped to the merchant that owns the original payment (a merchant can never refund another merchant's payment, enforced server-side regardless of what the UI shows).

---

**`POST /v1/payments/{id}/capture`**

*Purpose:* Complete the second step of a card's authorize-then-capture flow (Part 4, Part 7.5), actually moving the funds that were held during authorization.

*Request headers:* same `Authorization` + `Idempotency-Key` pattern as above.

*Request body [ILLUSTRATIVE]:*
```json
{
  "amount": 99900
}
```
*(Supports capturing less than the authorized amount — a partial capture — but never more.)*

*Success response (`200 OK`) [ILLUSTRATIVE]:*
```json
{
  "id": "pay_x9y8z7",
  "status": "success",
  "captured_amount": 99900
}
```

*Conflict error, capturing an already-expired authorization (`409 Conflict`) [ILLUSTRATIVE]:*
```json
{
  "error": {
    "code": "AUTHORIZATION_EXPIRED",
    "description": "This payment's authorization window has expired and can no longer be captured. It has been auto-voided."
  }
}
```

*Business-logic note:* this is exactly the endpoint that makes Part 5's `AUTHORIZED → SUCCESS` transition happen — until this call succeeds, the customer's funds are *held*, not moved, which is why Part 25.4's test case ("authorization not captured within the allowed window → auto-voided") matters: a held authorization that's simply forgotten about is a real customer-facing problem, not a harmless no-op.

## 18.4 A Webhook Payload, Concretely

Part 7.7 describes webhook *behavior* (signing, retries, backoff). Here's the actual payload shape a merchant's endpoint receives for a `payment.success` event [ILLUSTRATIVE]:

```json
{
  "event": "payment.success",
  "event_id": "evt_p8q9r0",
  "created_at": "2026-01-15T10:30:02Z",
  "data": {
    "payment_id": "pay_x9y8z7",
    "order_id": "order_a1b2c3",
    "amount": 99900,
    "currency": "INR",
    "method": "upi",
    "status": "success"
  }
}
```

*Header the merchant uses to verify authenticity:*
```text
X-PAPG-Signature: <HMAC-SHA256 of the raw request body, using the merchant's webhook secret>
```

**Why `event_id` is a separate field from `payment_id`:** a merchant's own dedup logic (Part 9.6's "at-least-once delivery" principle) needs to key off `event_id`, not `payment_id` — the *same* payment can legitimately generate multiple different events over its lifetime (`payment.success`, then later `payment.refunded`), each with its own unique `event_id`, while sharing one `payment_id` throughout. Deduping by `payment_id` alone would incorrectly treat a genuine later event as a duplicate of an earlier one.

The remaining endpoints (`GET /payments/{id}`, `GET /settlements`, `GET /reconciliation`) follow the same documentation shape and map directly onto the modules described in Part 7.

---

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

# PART 20 — Complete Development Roadmap

## 20.1 The 12 Phases

| Phase | Focus | Depends On |
|---|---|---|
| **1. Foundation** | Core infrastructure: repo structure, CI/CD skeleton, base database schema, environment setup | — |
| **2. Merchant Management** | Onboarding, KYC, RBAC | Phase 1 |
| **3. Payment APIs** | The API contract layer — `POST /payments` and friends, before full processing logic exists | Phase 2 |
| **4. Payment Processing** | Real integration with at least one payment method (commonly UPI first, given its dominance in Indian consumer payments) | Phase 3 |
| **5. Ledger** | The double-entry ledger engine — arguably the single most important phase to get *architecturally* right early, since everything downstream depends on it | Phase 4 |
| **6. Refunds** | Refund and reversal flows | Phase 5 |
| **7. Settlement** | Batch payout logic | Phase 5, 6 |
| **8. Reconciliation** | Matching engine against bank settlement files | Phase 7 |
| **9. Reporting** | Merchant and internal reporting | Phase 5 onward |
| **10. Risk & Security** | Fraud scoring, full security hardening, PCI-relevant controls | Can begin in parallel from Phase 1, but must be complete before real transaction volume |
| **11. Performance** | Load/stress testing and optimization at realistic scale | Requires most functional phases substantially complete |
| **12. Production Infrastructure** | Full HA/DR setup, observability, on-call readiness | Alongside/after Phase 11, before real launch |

## 20.2 Why This Order

Phases 1–5 build the absolute non-negotiable core: without merchant management, you have no one to process payments for; without a correct ledger, every phase after it inherits a foundational bug. Security and QA (Phase 10, and testing throughout) are shown as parallel tracks rather than a single late phase specifically **because bolting security and testing on at the end of a financial system is a well-documented anti-pattern** — by the time Phase 10 formally starts, security-relevant decisions (how data is stored, how auth works) should already be right, not retrofitted.

---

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

---

# PART 22 — Team Structure

| Role | Core Responsibility |
|---|---|
| **Product Manager** | Owns the "what and why" — prioritizes features against business goals. |
| **Business Analyst** | Translates business needs into detailed requirements (Part 6). |
| **Backend Engineer** | Builds the core services — payment processing, ledger, settlement, APIs. |
| **Frontend Engineer** | Builds the checkout experience and dashboards. |
| **QA / SDET** | Owns test strategy and automation across every layer in Part 11. |
| **Performance Engineer** | Owns load/stress testing and capacity planning (Part 14) — sometimes a specialization within QA rather than a fully separate role, depending on team size. |
| **DevOps Engineer** | Owns CI/CD, deployment automation (Part 10). |
| **Cloud Engineer** | Owns cloud infrastructure provisioning and cost/architecture decisions (Part 9.9). |
| **Security Engineer** | Owns the security program (Part 12) — threat modeling, vulnerability management, incident response. |
| **Data Engineer** | Owns data pipelines feeding reporting/analytics (Part 7.13) without impacting the core transactional path. |
| **DBA (Database Administrator)** | Owns database performance, backup/restore reliability, schema evolution. |
| **SRE (Site Reliability Engineer)** | Owns production reliability, on-call response, incident postmortems (Parts 13, 16). |
| **Architect** | Owns overall system design coherence across all the above. |
| **Compliance / Risk Specialist** | Owns the regulatory relationship — RBI filings, KYC/AML policy, audit readiness (Parts 2, 3, 7.11). |

A very small team building an early prototype will naturally have one person wearing several of these hats at once — that's normal and expected at that stage. As the platform approaches handling real transaction volume, the roles around ledger correctness, security, and compliance in particular should not remain permanently understaffed.

---

# PART 23 — Cost & Infrastructure Thinking

**[ILLUSTRATIVE ONLY — these are conceptual cost *drivers*, not real prices. Actual costs vary enormously by cloud provider, region, negotiated pricing, and scale, and change over time. Never treat any number below as a real quote.]**

| Cost Driver | Why It Grows |
|---|---|
| **Compute** | More transaction volume → more service instances needed |
| **Database** | Transaction/ledger data grows continuously and rarely shrinks; read replicas add cost linearly |
| **Storage** | Documents, logs, and archived records accumulate over time |
| **Network** | Data transfer between services/regions, and to end users |
| **Logs & Monitoring** | High-cardinality logging (e.g., logging every field of every request) can become surprisingly expensive at scale |
| **Kubernetes** | Cluster management overhead, plus the underlying compute it schedules |
| **Messaging (Kafka/RabbitMQ)** | Broker infrastructure scales with event volume and retention period |
| **CDN** | Scales with static asset traffic volume |
| **Security Services** | WAF, vulnerability scanning, secrets management, and audit tooling all typically carry their own cost |

**The general principle:** the two biggest, easiest-to-underestimate cost drivers in a payments system specifically tend to be (a) database costs, because financial data legally often can't simply be deleted after a short retention window, and (b) observability/logging costs, because payment systems need unusually thorough logging for both debugging and audit purposes.

---

# PART 24 — Complete Sample Architecture

```text
                              INTERNET
                                 │
                                 ▼
                            CDN / WAF
                                 │
                                 ▼
                          Load Balancer
                                 │
                ┌────────────────┴────────────────┐
                ▼                                  ▼
           API Gateway                      Web Application
        (auth, rate limiting)              (checkout, dashboard)
                │
                ▼
          Authentication Service
                │
                ▼
           Payment Service
                │
      ┌─────────┼──────────┐
      ▼         ▼          ▼
   Ledger     Risk      Webhook
  Service    Service   Dispatcher
      │         │          │
      └─────────┼──────────┘
                 ▼
              Event Bus (Kafka)
                 │
      ┌──────────┼───────────┐
      ▼          ▼           ▼
 Settlement  Reconciliation  Reporting
   Service      Service       Service
      │
      ▼
 Databases (Postgres) / Cache (Redis) / Object Storage
```

<div class="diagram-block">
  <img src="assets/images/pg_enterprise_animated_architecture.svg" alt="Animated enterprise-level PAPG architecture diagram" loading="lazy">
  <p class="diagram-caption">The same architecture, animated, showing data flow direction between components.</p>
</div>

<div class="diagram-block">
  <img src="assets/images/pg_microservices_system_architecture_animated.svg" alt="Animated microservices breakdown diagram" loading="lazy">
  <p class="diagram-caption">A closer look at the microservice boundaries themselves.</p>
</div>

**Component-by-component explanation:**
- **CDN/WAF:** Serves static assets fast and filters obviously malicious traffic before it reaches your infrastructure.
- **Load Balancer:** Distributes traffic across healthy instances (Part 9.7).
- **API Gateway:** Single entry point enforcing authentication and rate limits before anything reaches internal services (Part 9.3).
- **Authentication Service:** Verifies identity for both merchant-side and internal users (Part 7.3).
- **Payment Service:** The core orchestrator — implements the state machine (Part 5) and drives the payment lifecycle (Part 4).
- **Ledger Service:** Records every financial movement immutably (Part 21).
- **Risk Service:** Scores transactions in real time (Part 7.11).
- **Webhook Dispatcher:** Delivers async notifications to merchants (Part 7.7).
- **Event Bus:** Decouples services — the Payment Service doesn't need to know who's listening for its events, it just publishes them (Part 9.6).
- **Settlement / Reconciliation / Reporting Services:** Consume events asynchronously to do their respective jobs without slowing down the real-time payment path.
- **Databases/Cache/Storage:** The persistence layer underneath everything (Part 9.4, 9.5).

## 24.1 The Whole Guide, as One Map

Every part of this guide is really a close-up of one piece of the diagram below. If you've read the whole thing, this is the picture all of it was zooming into — the same map Part 1.4 promised at the very start, now with every layer filled in.

```mermaid
flowchart TD
    Customer([Customer]) --> Merchant[Merchant App/Site]
    Merchant --> Frontend["Frontend: SDK / Hosted Checkout<br/>(Part 19)"]
    Frontend --> Gateway["API Gateway<br/>(Part 9.3)"]
    Gateway --> Orchestration["Payment Orchestration<br/>(Part 5, Part 7.4)"]
    Orchestration --> Risk["Risk / Fraud Engine<br/>(Part 7.11)"]
    Risk -->|APPROVE| Methods
    Risk -->|BLOCK| Blocked([Payment blocked — Part 7.11])

    subgraph Methods["Payment Method (Part 7.5, Part 2.6)"]
        direction LR
        UPI[UPI] 
        Cards[Cards]
        NB[Net Banking]
        IMPS[IMPS]
        NEFT[NEFT]
        RTGS[RTGS]
    end

    Methods --> External["External Payment Ecosystem<br/>NPCI / Card Networks / Banks<br/>(Part 2)"]
    External --> Processing["Transaction Processing<br/>State Machine (Part 5)"]
    Processing --> Ledger["Ledger<br/>(Part 21)"]
    Ledger --> RRD["Refund / Reversal / Dispute<br/>(Part 7.6, 7.12)"]
    Ledger --> Settlement["Settlement<br/>(Part 16)"]
    Settlement --> Reconciliation["Reconciliation<br/>(Part 15)"]
    Reconciliation --> Reporting["Merchant Reporting<br/>(Part 7.13, 19)"]
    Processing -.webhook.-> Merchant
    Ledger --> Monitoring["Monitoring / Audit / Compliance<br/>(Part 12, 13, 30)"]
```

<div class="diagram-legend"><strong>Legend:</strong> solid arrow = request/data moving forward in the main flow. Dashed arrow = an asynchronous callback (the webhook, firing independently of the main flow's own progress). Every box name links to the Part that covers it — this diagram is intentionally a map, not a replacement for reading those parts.</div>

**How to use this map:** if you're not sure which part of the guide explains something you're building, find it on this diagram first — every box names the Part that covers it in depth. This is deliberately the *last* diagram in the guide's architecture section, not the first, because it only actually makes sense once every piece it references has already been explained on its own.

---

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

## 25.10 Reconciliation
- A transaction present in the bank's settlement file but missing internally → flagged as a mismatch requiring investigation, not silently ignored. *Intent: this is the actual safety net that catches every "lost webhook" scenario across the whole system.*

## 25.11 Ledger
- After any sequence of test scenarios, `sum(all debit entries) == sum(all credit entries)`. *Intent: the ledger's fundamental invariant — if this ever fails, something in the system is financially inconsistent.*

## 25.12 Reports
- A report filtered to a specific date range includes exactly the transactions in that range, no more, no fewer, across a timezone boundary. *Intent: catches the timezone-handling bug class described in Part 8, scenario 17.*

## 25.13 API (General Contract)
- Every documented error response actually matches the documented shape and HTTP status code. *Intent: confirms client integrations built against the docs won't break unexpectedly.*

## 25.14 Security
- Attempting SQL injection via a search/filter field → safely rejected/escaped, no query manipulation possible. *Intent: standard baseline security regression test.*
- A webhook signature is intentionally tampered with → the receiver-side verification (documented for merchants) would reject it — verify the signing mechanism itself produces a signature that changes if the payload changes at all.

## 25.15 Performance
- Sustained load at the target TPS for at least the length of a realistic peak traffic window (not just a few seconds) → P99 latency and error rate stay within defined targets throughout. *Intent: short load-test bursts hide problems (like connection pool exhaustion) that only appear under sustained load.*

## 25.16 Failure Scenarios
- Every row of Part 8's table has a corresponding automated or documented manual test. *Intent: this table is, in effect, a checklist — treat it as one.*

---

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

# PART 27 — Learning Path

```text
Stage 1: Payment Fundamentals (Parts 1–3)
   ↓  What to learn: money movement, PG vs PA, core vocabulary
   ↓  Why: everything else depends on these being solid
   ↓  Prerequisite: none
   ↓  Exercise: explain PG vs PA to someone else in your own words, using the tea-stall example
   ↓  Outcome: you can correctly use every term in Part 3's vocabulary table

Stage 2: Indian Payment Ecosystem (Part 2, revisited deeper)
   ↓  What: RBI, NPCI, UPI/IMPS/NEFT/RTGS, cards, wallets
   ↓  Why: this domain is India-specific; generic global payments knowledge isn't enough
   ↓  Prerequisite: Stage 1
   ↓  Exercise: draw the full participant chain for a UPI payment from memory
   ↓  Outcome: you can name every rail and explain when each is used

Stage 3: PAPG Architecture (Parts 4, 5, 7, 24)
   ↓  What: full lifecycle, state machine, product modules, sample architecture
   ↓  Why: this is "how the system actually works" end to end
   ↓  Prerequisite: Stage 2
   ↓  Exercise: draw the full sample architecture (Part 24) from memory, labeling every component's job
   ↓  Outcome: you can explain what happens, step by step, when a customer clicks "Pay"

Stage 4: APIs (Part 18)
   ↓  What: request/response design, idempotency, error handling
   ↓  Why: this is the actual contract developers build against
   ↓  Prerequisite: Stage 3
   ↓  Exercise: design the `POST /payments/{id}/refund` endpoint fully yourself, then compare to Part 18's pattern
   ↓  Outcome: you can write a complete, well-specified API endpoint

Stage 5: Databases (Parts 9.4, 21)
   ↓  What: ACID, the paise-integer rule, double-entry ledgers
   ↓  Why: get this wrong and every later phase inherits the bug
   ↓  Prerequisite: Stage 4
   ↓  Exercise: design a schema for refunds that makes double-refunding structurally impossible
   ↓  Outcome: you understand why financial data needs different discipline than typical app data

Stage 6: Backend (Parts 7, 9.2, 9.6)
   ↓  What: modules, language choices, messaging/event architecture
   ↓  Why: this is where the actual product gets built
   ↓  Prerequisite: Stage 5
   ↓  Exercise: pick a stack for a hypothetical small team and justify each choice
   ↓  Outcome: you can reason about technology trade-offs, not just name technologies

Stage 7: Frontend (Part 19)
   ↓  What: dashboard/checkout UX design
   ↓  Why: the system still needs to be usable by real humans
   ↓  Prerequisite: Stage 6 (to know what data is actually available to display)
   ↓  Exercise: wireframe the refund screen described in Part 19.2
   ↓  Outcome: you can translate backend capability into a usable UI flow

Stage 8: QA (Parts 11, 25)
   ↓  What: the full testing pyramid, the test case library
   ↓  Why: financial software bugs are uniquely expensive
   ↓  Prerequisite: Stage 6 (need to know what's being tested)
   ↓  Exercise: write five negative test cases for the payment initiation endpoint not already listed in Part 25
   ↓  Outcome: you think in terms of "what could go wrong" by default

Stage 9: Security (Part 12)
   ↓  What: OWASP basics, tokenization, PCI DSS awareness
   ↓  Why: financial systems are high-value attack targets
   ↓  Prerequisite: Stage 6
   ↓  Exercise: identify which OWASP Top 10 category each Part 12 concept maps to
   ↓  Outcome: you build with a security-first mindset, not as an afterthought

Stage 10: Performance (Part 14)
   ↓  What: load/stress/spike/soak testing, percentile latency
   ↓  Why: a payment system that's correct but too slow under load is still broken in production
   ↓  Prerequisite: Stage 6, 8
   ↓  Exercise: design a load test plan for 200 TPS sustained for 30 minutes
   ↓  Outcome: you can reason about P99 latency, not just averages

Stage 11: DevOps (Part 10)
   ↓  What: the full CI/CD pipeline, canary deployment
   ↓  Why: how code safely reaches real customers
   ↓  Prerequisite: Stage 6
   ↓  Exercise: sketch a CI/CD pipeline for a two-service PAPG prototype
   ↓  Outcome: you understand how a change goes from a developer's laptop to production safely

Stage 12: Production Architecture (Parts 13, 16, 17)
   ↓  What: HA/DR, RPO/RTO, observability
   ↓  Why: this is what separates a working demo from a production system
   ↓  Prerequisite: Stages 1–11
   ↓  Exercise: define an RPO/RTO for a hypothetical PAPG and justify the numbers
   ↓  Outcome: you can reason about production readiness like an SRE, not just a developer

Stage 13: Advanced Payment Engineering
   ↓  What: ISO 20022 depth, multi-rail routing/orchestration, advanced reconciliation edge cases
   ↓  Why: this is where "I can build a prototype" becomes "I can operate a real platform"
   ↓  Prerequisite: Stages 1–12
   ↓  Exercise: design a routing strategy that picks between two UPI bank partners based on real-time success rate
   ↓  Outcome: you're ready for Part 29's Project-Building Track with real depth behind you
```

---

# PART 28 — Research Methodology: How to Verify Anything in This Guide (or Learn More)

This guide labels every claim (`[REGULATORY]`, `[INDUSTRY]`, `[TECHNICAL]`, `[ILLUSTRATIVE]`, `[DESIGN CHOICE]`) specifically so you know what still needs independent verification before you rely on it for a real decision — especially anything regulatory, since rules, thresholds, and requirements change over time.

## 28.1 Where to Verify Regulatory and Standards Claims

| Source Type | Use For | Where |
|---|---|---|
| **RBI** | Payment Aggregator licensing rules, net-worth requirements, security directions, PPI (wallet) rules | rbi.org.in — official notifications and master directions |
| **NPCI** | UPI, IMPS, RuPay, BBPS technical/product specifications | npci.org.in |
| **ISO** | ISO 20022 message standards | iso20022.org |
| **Bank Documentation** | Specific bank integration requirements | Each bank's own developer/partner documentation |
| **Payment Network Documentation** | Visa/Mastercard technical specs, card scheme rules | Each network's official developer portal |
| **Public API Documentation** | Real-world PG/PA API design patterns (for learning shape, not for copying any specific company's implementation) | Official docs of established payment providers |
| **PCI Security Standards Council** | PCI DSS requirements | pcisecuritystandards.org |
| **Engineering Literature** | Distributed systems, database, and reliability patterns referenced throughout | Established, peer-reviewed or widely-adopted engineering texts and official technology documentation (e.g., official docs for Kafka, PostgreSQL, Kubernetes) |

## 28.2 How to Tell the Difference Between These Source Types

- **A regulatory fact** answers "is this legally required?" — always trace it to RBI/NPCI/an official government source, not a blog post summarizing one.
- **A technical standard** answers "how does this protocol/format work?" — trace to the standard body itself (ISO, IETF, etc.) or official technology documentation.
- **An industry practice** answers "how do most companies in this space typically do this?" — this is softer than regulation; it's common convention, not law, and it can be a legitimate design choice to deviate from it with good reason.
- **A design recommendation** (marked `[DESIGN CHOICE]` in this guide) is one reasonable option among several — treat these as a starting point for your own judgment, not gospel.
- **An illustrative example** (marked `[ILLUSTRATIVE]`) is fictional, used purely to make an abstract idea concrete — never treat a specific number, name, or API response shown as `[ILLUSTRATIVE]` in this guide as real.

**Prioritize primary, authoritative sources over blog posts and SEO-optimized articles** — third-party summaries are convenient but are frequently outdated or subtly wrong, especially for anything regulatory, where the actual rule may have been amended since the article was written.

---

# PART 29 — Project-Building Track: From "I Have an Idea" to a Real (or Real-ish) PAPG

## 29.1 The Full Path

```text
Idea
  ↓
Research (this entire guide is exactly that step)
  ↓
Regulatory Understanding (Parts 2, 3 — know what license you'd actually need for real money)
  ↓
Product Requirements (Part 6)
  ↓
Architecture (Parts 7, 24)
  ↓
Technology Selection (Part 9)
  ↓
Database Design (Part 21)
  ↓
API Design (Part 18)
  ↓
Development (Part 20's 12 phases)
  ↓
Testing (Parts 11, 25)
  ↓
Security (Part 12)
  ↓
Performance (Part 14)
  ↓
Infrastructure (Parts 9.8–9.9, 10)
  ↓
Observability (Part 17-equivalent concepts referenced throughout Parts 13, 16)
  ↓
Pilot (a small, controlled first real or sandboxed rollout)
  ↓
Production Readiness Review
  ↓
Operations (ongoing support, Part 22's team roles)
  ↓
Scaling (Parts 14, 16, 24 revisited at higher load)
```

## 29.2 The Single Most Important Distinction in This Entire Guide

> **Educational prototype vs. production financial system — these are not the same thing, and this guide does not imply otherwise.**

Everything in this guide — including `openpapg-platform`, if you build it following this roadmap — is meant to teach the *shape* of a real PAPG: the architecture, the APIs, the failure handling, the testing discipline. Building this as a learning project or portfolio piece is genuinely valuable and demonstrates real, serious engineering understanding.

But actually **holding and moving real customers' real money** is a different threshold entirely — it requires, at minimum: the RBI Payment Aggregator authorization described in Part 3 (a real legal license, with real net-worth and compliance requirements that must be verified against current RBI publications, not assumed from this guide); a real nodal bank account relationship with a scheduled commercial bank; genuine PCI DSS compliance if handling card data; a real compliance/legal function (Part 22); and production-grade security, reliability, and audit practices that go well beyond what any single learning guide can certify as "done."

**A tutorial-quality implementation is not automatically suitable for handling real customer funds, no matter how well it follows this guide.** If the goal ever shifts from "learn how this works" to "actually launch a business that moves real money," the next real step isn't more code — it's talking to a compliance/legal professional about the RBI authorization process specifically, before writing another line of production payment logic.

## 29.3 Where to Start, Practically

If you're building `openpapg-platform` as a hands-on learning project following this guide:

1. Start with **Phase 1–3** from Part 20 (Foundation, Merchant Management, Payment APIs) using sandbox/test credentials from a real payment provider's developer program — never real bank connections — so you get genuine hands-on experience against a real (test-mode) network without any real regulatory exposure.
2. Build the **ledger (Phase 5)** carefully and early — it's the part every other phase depends on architecturally, and the part most worth getting right the first time rather than retrofitting later.
3. Write tests **as you build**, using Part 25's test library as a running checklist — not as a separate phase bolted on afterward.
4. Treat every "what can go wrong" scenario in Part 8 as a requirement, not an afterthought — a prototype that only handles the happy path isn't demonstrating PAPG engineering skill; correctly handling the failure scenarios is the actual skill this domain rewards.

---

# PART 30 — Regulatory Traceability Matrix

Every `[REGULATORY]`-labeled claim made across Parts 1–29 is collected here in one place, so you never have to hunt back through 29 parts to find where a specific rule was cited or what it actually implies for the platform. Treat this as an **index into the guide**, not a replacement for reading the primary source — every row still carries the same standing instruction the rest of this guide does: **verify directly against the current official publication before relying on it in any real decision.**

## 30.1 How to Read This Table

| Column | Meaning |
|---|---|
| **Regulation / Rule** | The specific framework or requirement, as named in this guide |
| **Authority** | Who issues and enforces it |
| **Applies To** | Which participant in the ecosystem (Part 2.3) it binds |
| **Core Requirement** | What it actually obligates, in one line |
| **Impact if Ignored** | What breaks — product, technical, or operational — if a PAPG treats this as optional |
| **Guide Part** | Where this guide explains it in full |
| **Verify Before Citing** | Where to check the current, authoritative text |

## 30.2 The Matrix

| Regulation / Rule | Authority | Applies To | Core Requirement | Impact if Ignored | Guide Part | Verify Before Citing |
|---|---|---|---|---|---|---|
| RBI (Regulation of Payment Aggregators) Directions, 2025 | RBI | Payment Aggregators (PA-O / PA-P / PA-CB) | Authorization required to operate as a PA; ₹15cr net worth at application, ₹25cr within 2 years; consolidated framework replacing the 2020–21 guidelines | Operating as an unauthorized PA; miscalculating capital-adequacy compliance | 3.1, 3.2 | rbi.org.in |
| Escrow / nodal account rules | RBI | Payment Aggregators | Customer funds held in a ring-fenced escrow account at a scheduled commercial bank; interest limited to the "core portion" (26-fortnight lowest-balance average); no PA operational spending from the account | Commingling customer funds with operating funds; miscalculating permissible interest | 3.2 | rbi.org.in |
| Payment and Settlement Systems Act, 2007 (incl. Section 10A) | RBI / Government of India | Payment system operators generally; Section 10A specifically covers MDR | Legal basis for RBI's authority to regulate payment systems; Section 10A mandates zero MDR on RuPay debit and UPI transactions | Charging a merchant MDR on an instrument where it's legally prohibited | 2.6, 3.1 | rbi.org.in |
| UDIR (Unified Dispute and Issue Resolution) | NPCI | UPI-participating banks, PSPs, TPAPs | UPI complaints/disputes must be raised and tracked through NPCI's own centralized platform, on NPCI's own TAT schedule | Building an ad-hoc dispute process that silently drifts out of sync with the network's authoritative dispute state | 7.12 | npci.org.in |
| Card-on-File Tokenisation (CoFT) mandate | RBI | Merchants, PAs, PGs — anyone in the card transaction chain except the issuer/network | Since 1 Oct 2022, raw card number/CVV/expiry cannot be stored for recurring/future use by any party except the card issuer or network | Storing raw card data for a "save this card" feature — a direct compliance violation, not just a security weakness | 12.1 | rbi.org.in |
| Additional Factor of Authentication (AFA) / 3D Secure | RBI | Card-not-present transactions | A second authentication factor is mandatory beyond the card number itself | Approving a card-not-present transaction on card data alone | 7.5 | rbi.org.in |
| Digital Payments — E-Mandate Framework | RBI | Recurring-payment mandates (NACH and UPI AutoPay alike) | First debit under a mandate requires full AFA; subsequent debits below the threshold don't, but require advance customer notification and a working cancellation path | Silently debiting a customer without the required pre-debit notice, even where AFA itself is legitimately skipped | 7.5 | rbi.org.in |
| PCI DSS | PCI Security Standards Council (industry body, not a government regulator) | Any system that stores, processes, or transmits card data | A defined set of security controls over the cardholder data environment | Non-compliance can mean loss of the ability to process card payments at all, independent of any RBI action | 12.1 | pcisecuritystandards.org |
| RTGS on ISO 20022 | RBI | High-value interbank transfers | RTGS has run on ISO 20022-formatted messaging since its 2013 system upgrade | Assuming RTGS integration requires a legacy proprietary format when it's actually been ISO 20022 for over a decade | 17.4 | rbi.org.in |
| NEFT/retail-rail ISO 20022 migration | RBI | RBI-operated retail payment systems | A directed migration of RBI's own operated systems to ISO 20022 formatting | Building a bank-adapter data model too flat (a single narration string) to hold the structured fields the migration introduces | 17.4 | rbi.org.in |
| Business continuity / DR obligations for PAs | RBI | Authorized Payment Aggregators | A board-approved BCP/DR policy and periodic information-systems/cybersecurity audit, reportable to RBI | Treating DR as a purely internal SRE concern with nothing an external auditor can ask to see evidence of | 13.1 | rbi.org.in |
| Storage of Payment System Data (data localization) | RBI | All authorized Payment System Operators | Entire payment-system data (transaction details, payment-sensitive data, credentials) stored only on systems located in India | Choosing a non-India cloud region for any payment data, regardless of which provider | 9.9 | rbi.org.in |
| Digital Personal Data Protection (DPDP) Act, 2023 | Data Protection Board of India (under MeitY) | Any Data Fiduciary processing personal data, including a PAPG | Consent + plain-language notice for consent-based processing, purpose limitation, data-principal rights (access/correction/erasure), breach notification to the Board and affected individuals | Treating RBI security compliance as automatically covering data-privacy obligations — they are separate regimes | 12.3 | meity.gov.in |
| Grievance redressal / nodal officer requirement | RBI | Authorized Payment Aggregators | A designated, published officer for customer/merchant grievances, with a defined escalation matrix | A support inbox with no formally accountable owner or escalation path | 3.2 | rbi.org.in |
| Outsourcing risk management | RBI | Authorized Payment Aggregators using third-party vendors | The PA remains accountable for a vendor's data security and service quality even when a function is outsourced | Treating a vendor's failure as the vendor's compliance problem rather than the PA's own | 3.2 | rbi.org.in |
| RBI KYC Master Direction / PMLA AML obligations | RBI / FIU-IND | Payment Aggregators (merchant KYC), banks | Risk-based customer due diligence, beneficial-ownership identification, sanctions/PEP screening, ongoing transaction monitoring, STR filing to FIU-IND when required | Onboarding a merchant on identity checks alone with no ongoing monitoring, or failing to file a required STR | 7.2 | rbi.org.in |
| CERT-In cybersecurity incident reporting | CERT-In (under the IT Act, 2000, Section 70B) | Service providers, intermediaries, body corporates — explicitly including digital payment systems | Mandatory reporting of defined cybersecurity incident categories within 6 hours of noticing them | Missing the 6-hour window because no pre-built reporting path exists — a separate, harder deadline than RBI's own incident processes | 13.1 | cert-in.org.in |

## 30.3 What's Deliberately Not in This Table

This matrix covers what this guide actually researched and cited. It is **not** a complete regulatory-compliance checklist for launching a real PA — notably absent, and requiring dedicated legal/compliance research before any real launch: the *full* depth of KYC/AML/PMLA obligations beyond the CDD/EDD/STR overview in Part 7.2, FEMA implications for any cross-border (PA-CB) flow, GST treatment of PA fees, and any state-specific or sector-specific rules for particular merchant categories. **[REGULATORY — this guide's coverage is a starting map, not a compliance sign-off]**.

---

## Closing Note

This guide is long on purpose — payments is a domain where the *edge cases* (a timeout, a duplicate webhook, a mid-flight network drop) matter as much as the happy path, often more, because they're exactly where real money gets lost, duplicated, or stuck if the system isn't built to handle them deliberately. If you've read this end to end, you now have the same vocabulary and mental model a working payments engineer uses — the next step is applying it, one phase of Part 20's roadmap at a time.

*This guide lives alongside the code it describes — see the repo root [`README.md`](../README.md) for current build status and how to run what's been built so far against Part 20's roadmap.*
