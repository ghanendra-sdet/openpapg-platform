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

---
