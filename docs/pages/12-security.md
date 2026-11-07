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
| **OWASP** | The Open Worldwide Application Security Project (renamed from "Open Web Application Security Project" in 2023) — publishes the widely referenced "OWASP Top 10" list of the most common web application vulnerability classes, currently the 2025 edition **[INDUSTRY]**. A useful baseline checklist, not a complete security program on its own. |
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
| **PCI DSS** | Payment Card Industry Data Security Standard — a set of security requirements for any system that handles card data **[REGULATORY/INDUSTRY STANDARD — verify current version and applicable requirements directly against the official PCI SSC documentation, as even the concrete version/date facts below can be superseded by a later revision]**. Tokenization (above) is one of the most effective ways to reduce how much of your own infrastructure falls under strict PCI DSS scope in the first place. **Concretely, as of this guide's most recent update:** version 4.0.1 is the only currently valid version — v3.2.1 was formally retired on 31 December 2024, and the full set of "future-dated" requirements introduced by v4.0 (there were 51 of them) became mandatory on 31 March 2025, meaning there is no more grace period left to plan around. Two of the now-mandatory requirements that most directly affect how a PAPG's own internal tooling is built: **Requirement 8.4** — multi-factor authentication is mandatory for *all* access into the cardholder data environment, not only remote access as under the older standard; and **Requirement 6.4.3** — every script that runs on a payment page must be explicitly documented, authorized, and integrity-checked, specifically to defend against a script being silently modified to skim card data client-side (a real attack class, not a hypothetical one). |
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

### Worked Example: What Tokenization Actually Replaces, End to End

The table above defines tokenization in one line. Here's the flow it's actually describing, for a customer saving a card for repeat checkout — the exact scenario Part 12.1's CoFT mandate governs:

```mermaid
sequenceDiagram
    actor Customer
    participant Merchant as Merchant Checkout
    participant PG as PG (OpenPAPG)
    participant Network as Card Network's TSP<br/>(Part 2.4)
    participant Vault as Network's Token Vault

    Customer->>Merchant: Enters full card number, checks "Save this card"
    Merchant->>PG: Forwards card details (never stored merchant-side)
    PG->>Network: Requests a network token for this card (CoFT flow)
    Network->>Vault: Generates token, stores the real PAN mapping
    Vault-->>Network: Token: "4XXX-tok-9f2a8b"
    Network-->>PG: Returns the token
    PG->>PG: Stores ONLY the token against the customer's saved-card record
    Note over PG: The real 16-digit PAN is never persisted<br/>anywhere in OpenPAPG's own database.
    Customer->>Merchant: Returns later, selects "pay with saved card"
    Merchant->>PG: Requests payment using the stored token
    PG->>Network: Presents token, network resolves it to the real PAN internally
    Network-->>PG: Authorization result (as if the real card had been entered again)
```

**What this diagram makes concrete that the table alone doesn't:** the token (`4XXX-tok-9f2a8b`) is what actually sits in OpenPAPG's `merchant_saved_cards`-style table — never the real PAN. If OpenPAPG's own database were ever breached, an attacker gets a value that's useless outside the specific network vault that issued it; it can't be used to make a payment on a *different* PAPG or a *different* merchant, because it was never a generic stand-in for the card — it's a network-specific reference the token vault alone knows how to resolve. This is also exactly why the CoFT mandate (12.1) phrases the rule as "no entity except the issuer or the network" — this diagram's `Vault` is operated by the network, and only the network's own systems ever see the token-to-PAN mapping resolved in both directions.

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

**Current status as of this guide's most recent update [REGULATORY — verify the live compliance timeline directly at meity.gov.in before treating any date here as still accurate, since a phased rollout like this one can itself be amended]:** the Digital Personal Data Protection Rules, 2025 were formally notified on 13 November 2025, and — rather than one single "go live" date — they take effect in three distinct phases:

| Phase | Effective Date | What Actually Starts Applying |
|---|---|---|
| **Phase 1** | 13 November 2025 (immediate) | Core definitions, and the establishment of the Data Protection Board of India itself, including its rule-making and transitional powers |
| **Phase 2** | 13 November 2026 | Registration and operating conditions for **Consent Managers** — the licensed intermediaries a data principal can use to manage consent across multiple fiduciaries — and the Board's jurisdiction over breaches of those conditions |
| **Phase 3** | 13 May 2027 | The core, day-to-day operational obligations: consent-collection mechanics, the full set of Data Fiduciary obligations (and the stricter Significant Data Fiduciary tier), and the Board's remaining enforcement powers |

**Why this phasing matters for a PAPG's own planning, concretely:** "the Board exists" (true since Phase 1) does not mean "our consent flows and breach-notification processes are already legally required to be complete" — that obligation doesn't become fully enforceable until Phase 3, in May 2027. But **"it's not fully enforceable yet" is not the same as "safe to ignore while building"** — a PAPG whose architecture doesn't have a real mechanism for consent capture, purpose-limited data use, and data-principal rights fulfillment (Part 12.3's table above) by the time Phase 3 lands is not a PAPG that can retrofit that mechanism overnight; it's exactly the kind of foundational data-handling design decision this guide keeps insisting gets made early (the same argument Part 20.2 makes about security and ledger correctness generally). Treat the phase-in schedule as a *deadline to be ready by*, not permission to delay starting.

**How this differs from RBI's own data rules (Part 9.9):** RBI's data-localization requirement is about *where* payment data physically sits. DPDP is about *what you're allowed to do* with personal data regardless of where it sits. A PAPG needs to satisfy both, and they are not substitutes for each other — being fully RBI-compliant on storage location says nothing about whether your consent flow or breach-notification process satisfies DPDP.

---
