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

## 28.3 Worked Example: Verifying One Claim, Start to Finish

Section 28.2 describes the *categories* of source. Here's what actually applying that process looked like for one real claim in this guide — Part 2.6's discussion of MDR on UPI, which for a long time correctly read as "a live policy area, not settled history."

1. **Start from the label, not the content.** The claim was tagged `[REGULATORY — this specific area is actively evolving; verify the current position directly at rbi.org.in before citing]`. That label is itself an instruction: don't just repeat this from memory, go check.
2. **Search broadly first, then narrow toward primary sources.** An initial search surfaced a mix of news coverage and financial-advisory blog posts reporting a new MDR framework — useful as a signal that something had changed, but exactly the "secondary source" category 28.2 warns needs corroboration before citing.
3. **Find the actual primary document.** Among the results was a direct PDF from `financialservices.gov.in` — India's Department of Financial Services — titled an FAQ on "Merchant Discount Rate (MDR) on Select UPI (P2M) Transactions." That's the government source Part 28.1's table points to for exactly this kind of question, not a summary of it.
4. **Cross-check the specific numbers across multiple independent secondary sources**, since a single article can misreport a figure. Several independent outlets agreed on the same core numbers (0.4% MDR, ₹2,000 threshold, ₹300 cap above ₹75,000) — convergence across independently-written sources is a reasonable (though not perfect) confidence signal when you can't spend equal effort fully parsing every primary PDF yourself.
5. **Update the guide's own label to match what's now actually known** — from "a live policy area" to a dated, sourced framework with a specific effective date (15 October 2026), while keeping a narrower, still-honest caveat: the *exemption thresholds* could still be revised by a future circular, even though the framework's existence is no longer in question.

**The mistake this process is designed to catch:** taking the first search result's summary at face value and updating the guide's *number* without updating its *confidence level* to match. A claim that was genuinely uncertain six months ago and is now a dated, government-published framework needs its label to change too — not just its content — because the label is what tells the next reader how much independent verification they still owe it.

---
