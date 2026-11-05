# PART 20 — Complete Development Roadmap

## 20.1 The 12 Phases

| Phase | Focus | Depends On |
|---|---|---|
| **1. Foundation** | Core infrastructure: repo structure, CI/CD skeleton, base database schema, environment setup | — |
| **2. Merchant Management** | Onboarding, KYC, RBAC | Phase 1 |
| **3. Payment APIs** | The API contract layer — `POST /payments` and friends, before full processing logic exists | Phase 2 |
| **4. Payment Processing** | Real integration with at least one payment method (commonly UPI first, given its dominance in Indian consumer payments) | Phase 3 |
| **5. Ledger** | The double-entry ledger engine — arguably the single most important phase to get *architecturally* right early, since everything downstream depends on it | Phase 4 |
| **6. Refunds** | Refund and reversal flows | Phase 5 |
| **7. Settlement** | Batch payout logic | Phase 5, 6 |
| **8. Reconciliation** | Matching engine against bank settlement files | Phase 7 |
| **9. Reporting** | Merchant and internal reporting | Phase 5 onward |
| **10. Risk & Security** | Fraud scoring, full security hardening, PCI-relevant controls | Can begin in parallel from Phase 1, but must be complete before real transaction volume |
| **11. Performance** | Load/stress testing and optimization at realistic scale | Requires most functional phases substantially complete |
| **12. Production Infrastructure** | Full HA/DR setup, observability, on-call readiness | Alongside/after Phase 11, before real launch |

## 20.2 Why This Order

Phases 1–5 build the absolute non-negotiable core: without merchant management, you have no one to process payments for; without a correct ledger, every phase after it inherits a foundational bug. Security and QA (Phase 10, and testing throughout) are shown as parallel tracks rather than a single late phase specifically **because bolting security and testing on at the end of a financial system is a well-documented anti-pattern** — by the time Phase 10 formally starts, security-relevant decisions (how data is stored, how auth works) should already be right, not retrofitted.

## 20.3 The Dependency Graph, Not Just the Dependency Column

Section 20.1's table lists dependencies one row at a time, which hides something a flat table can't show well: several phases can genuinely run **in parallel**, and knowing which ones is what actually lets a small team parallelize work instead of proceeding strictly phase-by-phase.

```mermaid
flowchart TD
    P1["1. Foundation"] --> P2["2. Merchant Mgmt"]
    P2 --> P3["3. Payment APIs"]
    P3 --> P4["4. Payment Processing"]
    P4 --> P5["5. Ledger"]
    P5 --> P6["6. Refunds"]
    P5 --> P7["7. Settlement"]
    P6 --> P7
    P7 --> P8["8. Reconciliation"]
    P5 --> P9["9. Reporting"]
    P1 -.can start alongside Phase 1.-> P10["10. Risk & Security"]
    P4 --> P10
    P9 --> P11["11. Performance"]
    P8 --> P11
    P11 --> P12["12. Production Infra"]
    P10 --> P12
```

**What this graph makes visible that the table doesn't:** Phase 10 (Risk & Security) can genuinely start *alongside* Phase 1 — threat modeling, choosing an auth strategy, and setting up secrets management don't need the ledger to exist first — but it has a real hard dependency on Phase 4 before security testing can target actual payment flows. Phase 9 (Reporting) only needs the ledger (Phase 5), not refunds or settlement, so a team with spare capacity could build basic transaction reporting well before settlement logic (Phase 7) is finished. Phase 11 (Performance) is the graph's clearest bottleneck — it genuinely can't start in earnest until *both* reporting-adjacent functionality and reconciliation exist, because a performance test that doesn't yet exercise the reconciliation batch job (Part 15) isn't testing the system's real production load profile.

**The practical use of drawing this out for a real team:** a small team (Part 22) planning sprints off Section 20.1's table alone might default to treating every phase as strictly sequential, leaving obvious parallelization (security work starting on day one, reporting starting well before settlement is done) on the table simply because the table's "Depends On" column doesn't make the *absence* of a dependency as visible as its presence.

---
