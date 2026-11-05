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
  <img src="../assets/images/fintech_7_participants_ecosystem_animated.svg" alt="Animated diagram of the payment ecosystem participants - customer, merchant, PG, PA, network, issuer, acquirer" loading="lazy">
  <p class="diagram-caption">The participants from the table above, shown as one connected flow. <a href="../assets/images/fintech_7_participants_ecosystem_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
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

### The 30% Market-Share Cap on TPAPs — a Rule Aimed Squarely at Section 2.4's Duopoly

**[REGULATORY — verify the current deadline directly at npci.org.in before citing, as it has already been pushed back twice]** NPCI first proposed, in November 2020, that no single TPAP should be allowed to carry more than 30% of *overall UPI transaction volume* (measured as a rolling three-month average) — a direct response to the concentration risk of just one or two apps carrying most of the country's real-time payment traffic. The original compliance deadline was 31 December 2022. It has since been extended twice — first to December 2024, then again to **31 December 2026** — because the two largest TPAPs (Google Pay and PhonePe) together have continued to carry a combined share reported above 85% of UPI volume, and neither has been able to shrink toward the 30% ceiling on the original timeline.

**Why this matters for a PAPG's own risk thinking, not just as ecosystem trivia:** a rule that keeps getting extended is a live signal, not settled history — if it is ever actually enforced, an over-30% TPAP would have to stop onboarding new customers, which would visibly reshape which consumer apps carry the transaction volume a merchant-side PAPG receives. A PAPG's own routing/orchestration logic (Part 3.3's definition of Payment Orchestration) that assumes "customers mostly arrive via one or two dominant apps" is implicitly betting against this rule ever taking effect — worth knowing that's a live bet, not a fixed fact of the ecosystem.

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
| **UPI** | Real-time, per-transaction ("push") | ₹1 lakh/day for most person-to-person payments; for verified merchant (P2M) categories such as insurance, capital markets, travel, collections, and government e-marketplace transactions, NPCI's September 2025 revision raised the per-transaction cap to ₹5 lakh and the daily aggregate to ₹10 lakh | 24×7×365 | A 12-digit UPI transaction reference number |
| **IMPS** | Real-time, per-transaction | Commonly capped around ₹5 lakh per transaction — but set per bank/channel, not uniformly by NPCI | 24×7×365 (designed as an always-on rail from the start) | A UTR-style reference number, returned immediately |
| **NEFT** | Batch — 48 half-hourly settlement batches per day | No RBI-mandated minimum or maximum; the remitting bank may still apply its own cap | 24×7×365 since December 2019 (the old "bank hours only" restriction no longer applies) | A UTR (Unique Transaction Reference) |
| **RTGS** | Real-time, *gross* — each transaction settled individually, never netted with others | ₹2 lakh minimum, no maximum | 24×7×365 since December 2020 | A UTR |

**Why this distinction matters for a PAPG's bank-adapter layer (Part 9.2):** NEFT's batch model means a legitimately successful transfer can sit in a "pending" state for up to ~30 minutes waiting for the next batch — treating that as a failure and auto-retrying would risk creating a duplicate transfer. RTGS and IMPS, by contrast, settle individually and near-instantly, so a payment stuck "pending" for more than a few seconds on those rails is a genuine signal something needs investigating, not just "wait for the next batch."

**MDR and the RuPay/UPI carve-out — now a resolved framework, not just a carve-out [REGULATORY — verify the current position directly at rbi.org.in / financialservices.gov.in before citing, as figures and exemption thresholds could still be revised by future circular]:** RuPay debit cards and UPI person-to-person transactions have carried a mandatory **zero Merchant Discount Rate (MDR)** since 1 January 2020, under Section 10A of the Payment and Settlement Systems Act, 2007. Visa and Mastercard, as private international networks, were never covered by that carve-out — a PAPG charges (and itself pays upstream) real MDR on Visa/Mastercard transactions, commonly in the 0.4%–0.9% range for debit cards and meaningfully higher for credit cards.

**What changed:** for years this guide flagged "proposals to reintroduce MDR on UPI" as a live, unresolved policy question. It no longer is one. The Ministry of Finance's **UPI Merchant Discount Rate (MDR) Framework, 2026** takes effect **15 October 2026** and applies a real, non-zero MDR to a defined slice of UPI person-to-merchant (P2M) traffic:

| Category | MDR Treatment (effective 15 Oct 2026) |
|---|---|
| All person-to-person (P2P) UPI payments | Remain permanently free, at any amount |
| P2M payments up to ₹2,000 | Remain free |
| P2M payments above ₹2,000, general merchants | 0.4% MDR, capped at ₹300 per transaction for amounts ≥ ₹75,000 |
| P2M payments above ₹2,000, essential sectors (railways, telecom, agricultural inputs, among others) | A flat ₹5 MDR instead of the 0.4% rate |
| Small merchants with monthly UPI QR receipts under ₹1 lakh | Remain exempt regardless of individual transaction size |
| UPI Mandates / AutoPay (recurring debits, Part 7.5) | Remain outside MDR entirely |

Consumers are not charged under this framework either way — banks have been explicitly directed not to pass the MDR through to customers, and UPI apps are barred from layering their own platform fees on top. 5% of total MDR collected is earmarked for a dedicated fund aimed at expanding UPI acceptance among small merchants.

**Why this vindicates, rather than just updates, this guide's original architectural advice:** the advice below was written *before* this framework existed, specifically to warn against hardcoding "UPI = permanently zero fee." That warning has now been directly borne out — a PAPG's fee-calculation module (Part 16) should never hardcode any instrument's MDR as a permanent constant in application logic. MDR-by-instrument-type, including thresholds like the ₹2,000 free tier and the ₹75,000 fee cap above, belongs in merchant-configurable, date-versioned data that can change when the regulation does — exactly the failure mode this framework's real-world arrival just turned from "theoretical" into "the thing that actually happened."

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
