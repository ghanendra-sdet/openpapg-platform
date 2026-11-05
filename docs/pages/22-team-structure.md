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

## Worked Example: Who Actually Gets Paged at 3 AM

Part 13.2 defines the *metrics* a PAPG monitors. This is what actually happens when one of them crosses its alert threshold — the moment where "team structure" stops being an org chart and becomes a real, timed decision about who's responsible for what.

**3:14 AM — the payment success rate for UPI specifically drops 40% below baseline (Part 13.2), and an alert fires.**

```mermaid
flowchart TD
    Alert["3:14 AM: UPI success rate<br/>alert fires"] --> OnCall["SRE on-call<br/>(Part 13's primary responder)"]
    OnCall --> Triage{"Is this OUR bug,<br/>or a bank/NPCI-side outage?"}
    Triage -->|"Our deploy, ~20 min ago"| DevOps["DevOps Engineer:<br/>initiate rollback (Part 10.1's pipeline)"]
    Triage -->|"External — NPCI/bank adapter down"| BackendOwner["Backend Engineer who owns<br/>the UPI adapter (Part 9.2): circuit-break it,<br/>confirm other rails unaffected"]
    DevOps --> Verify["SRE confirms success rate<br/>recovers post-rollback"]
    BackendOwner --> Verify
    Verify --> Postmortem["Postmortem owned by SRE,<br/>reviewed by Architect"]
    Postmortem -->|"If a compliance-reportable incident<br/>(Part 13.1's CERT-In 6-hour clock)"| Compliance["Compliance/Risk Specialist:<br/>file the required report, on the clock"]
```

**Why the triage question ("our bug vs. external outage") is the first branch, not an afterthought:** the two paths have completely different correct responses, and picking the wrong one wastes the most valuable resource in an incident — time. Rolling back a deploy does nothing if NPCI itself is degraded; circuit-breaking the UPI adapter and waiting for NPCI to recover does nothing if the actual cause was a bug in the team's own last deploy. This is precisely why the SRE role (Part 22's table) exists as the primary responder rather than routing every alert straight to whichever engineer happens to own the affected code — someone needs to own the triage question itself, fast, before the right specialist is even paged.

**Why the Compliance/Risk Specialist appears at the *end* of this chain, not the start:** they're not who fixes the incident — they own a separate, real deadline that starts ticking the moment the incident is *noticed* (Part 13.1's CERT-In 6-hour window), regardless of how quickly the technical fix lands. An incident resolved technically in 20 minutes can still miss a compliance deadline if nobody loops in the person responsible for that separate clock — which is exactly why this role belongs in the escalation path at all, not just in a post-incident report distributed after the fact.

---
