# PART 27 — Learning Path

```text
Stage 1: Payment Fundamentals (Parts 1–3)
   ↓  What to learn: money movement, PG vs PA, core vocabulary, the paise invariant (Part 1.6)
   ↓  Why: everything else depends on these being solid
   ↓  Prerequisite: none
   ↓  Exercise: explain PG vs PA to someone else in your own words, using the tea-stall example —
   ↓             then explain why 0.1 + 0.2 not equaling 0.3 in code is a payments problem, not just a curiosity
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

## 27.1 Realistic Time Investment, by Background [ILLUSTRATIVE — highly dependent on individual pace and prior exposure]

The stage list above says *what* to learn and *why*, but deliberately doesn't say *how long* — because that genuinely differs by who's reading. A rough, honest range, assuming focused study rather than passive reading:

| Reader Background | Stages 1–3 (Fundamentals) | Stages 4–8 (Build & Test) | Stages 9–13 (Harden & Scale) |
|---|---|---|---|
| **Complete beginner, no tech background** | 1–2 weeks — this is genuinely new vocabulary and mental models, not just new syntax | Largely conceptual rather than hands-on; 2–3 weeks to follow the logic without necessarily writing the code | 1–2 weeks, conceptual |
| **Junior developer, new to payments** | 3–5 days — technical concepts are familiar, the *domain* isn't | 4–8 weeks, hands-on, if actually building something alongside reading (Part 29) | 2–4 weeks |
| **Experienced backend engineer, new to payments specifically** | 1–2 days | 2–4 weeks, hands-on — the slow part is domain-specific edge cases (Part 8), not the engineering itself | 1–2 weeks |
| **QA/SDET, any experience level** | 3–5 days | Stage 8 (Part 11, 25) will feel fastest of the group; Stages 4–7 take longer since building isn't the primary skill being exercised | 1–2 weeks, with Stage 9 (Security) and Stage 12 (Production) likely the most naturally engaging |

**Why this table exists at all, given how approximate it obviously is:** the single most common way self-paced technical learning stalls out is an unstated, unrealistic expectation ("I should finish this in a weekend") colliding with reality, and the disappointment causing someone to quit rather than adjust the plan. A rough, honest range — even a wide one — is more useful than no estimate, specifically because it's calibrated against *why* each stage takes as long as it does (new vocabulary vs. hands-on building vs. domain-specific edge cases), not just a number pulled from nowhere.

---
