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

## 30.3 What's Deliberately Not in This Table

This matrix covers what this guide actually researched and cited. It is **not** a complete regulatory-compliance checklist for launching a real PA — notably absent, and requiring dedicated legal/compliance research before any real launch: full KYC/AML/PMLA obligations, FEMA implications for any cross-border (PA-CB) flow, GST treatment of PA fees, IT Act / CERT-In incident-reporting obligations, and any state-specific or sector-specific rules for particular merchant categories. **[REGULATORY — this guide's coverage is a starting map, not a compliance sign-off]**.

---

## Closing Note

This guide is long on purpose — payments is a domain where the *edge cases* (a timeout, a duplicate webhook, a mid-flight network drop) matter as much as the happy path, often more, because they're exactly where real money gets lost, duplicated, or stuck if the system isn't built to handle them deliberately. If you've read this end to end, you now have the same vocabulary and mental model a working payments engineer uses — the next step is applying it, one phase of Part 20's roadmap at a time.

*This guide lives alongside the code it describes — see the repo root [`README.md`](../README.md) for current build status and how to run what's been built so far against Part 20's roadmap.*
