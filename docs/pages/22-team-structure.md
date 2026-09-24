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
