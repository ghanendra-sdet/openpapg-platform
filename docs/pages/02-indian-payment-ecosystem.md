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

**Why this matters for a PAPG specifically:** if OpenPAPG wants to accept UPI payments, it almost always integrates as a merchant-side technical layer sitting *in front of* one or more PSP Banks (or a bank's own UPI stack) — it is not, by default, a TPAP itself, and does not need to be one just to accept UPI payments from customers using their own existing UPI apps.

### TSP — a different, card-specific "T" acronym

Don't confuse **TPAP** (above, UPI-specific) with **TSP (Token Service Provider)** — a completely different concept from Part 12's tokenization discussion:

| Term | What It Is | Where It's Used |
|---|---|---|
| **TSP (Token Service Provider)** | The certified vault operator that generates and manages the mapping between a real card number (PAN) and its tokenized replacement, on behalf of a card network. | Each major card network runs or certifies its own TSP infrastructure (e.g., network tokenization services operated by Visa and Mastercard respectively) **[INDUSTRY — verify current certified TSP list per network]** |

A PAPG platform doesn't operate a TSP itself in almost any realistic scenario — it *calls* a card network's TSP as part of implementing tokenization (Part 12), the same way it calls NPCI's switch for UPI rather than building its own national payment network.

---
