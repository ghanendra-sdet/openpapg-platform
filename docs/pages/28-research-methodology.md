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
