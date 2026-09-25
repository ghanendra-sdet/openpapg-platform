# PART 12 — Security

## 12.1 Core Areas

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

---
