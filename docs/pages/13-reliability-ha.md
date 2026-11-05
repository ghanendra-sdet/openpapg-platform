# PART 13 — Reliability, High Availability & Observability

## 13.1 Reliability & High Availability Concepts

| Concept | Explanation |
|---|---|
| **Redundancy** | Running multiple instances of every critical component so no single failure takes down the system. |
| **Failover** | Automatically switching to a healthy redundant instance/region when the primary fails. |
| **Health Checks** | Continuous automated checks confirming a service instance is actually working, not just running. |
| **Circuit Breaker** | A pattern that stops calling a failing dependency after a threshold of failures, failing fast instead of piling up slow/hanging requests, and periodically testing if the dependency has recovered **[TECHNICAL]**. |
| **Retry (with Exponential Backoff)** | Retrying a failed operation, waiting progressively longer between attempts, to avoid hammering an already-struggling dependency. |
| **Timeout** | A hard limit on how long to wait for a response before giving up and handling it as a failure/pending case. |
| **Bulkhead** | Isolating resources (e.g., separate connection pools per dependency) so one failing dependency can't exhaust resources needed by unrelated healthy operations. |
| **Graceful Degradation** | Continuing to serve core functionality even when a non-critical dependency is down (e.g., payments still work even if the analytics/reporting service is unavailable). |
| **Multi-AZ** | Running infrastructure across multiple physically separate data centers within one region, so a single data center outage doesn't cause a full outage. |
| **Multi-Region** | Running infrastructure across geographically distant regions, protecting against a region-wide event. |
| **Disaster Recovery (DR)** | The overall plan and systems for recovering from a major failure. |
| **Backup / Restore** | Regularly saved copies of critical data, and a tested process to actually restore from them. |
| **RPO (Recovery Point Objective)** | How much data loss (measured in time) is acceptable in a disaster — e.g., "at most 5 minutes of transactions." |
| **RTO (Recovery Time Objective)** | How long the system is allowed to be down before it must be restored. |

**Realistic PAPG failure scenario applying these concepts:** the primary database region goes fully offline. A well-designed system fails over to a standby in a different region within its defined RTO, with data loss bounded by its defined RPO — and this entire sequence should be something the team has actually tested, not just documented on paper.

**The circuit breaker, as an actual state machine — the same discipline Part 5 applies to a payment applies here too:**

```mermaid
stateDiagram-v2
    [*] --> Closed: Normal operation
    Closed --> Open: Failure rate exceeds threshold<br/>(e.g., 50% of calls fail in 10s)
    Open --> HalfOpen: After a cooldown period<br/>(e.g., 30s)
    HalfOpen --> Closed: A limited number of trial<br/>requests succeed
    HalfOpen --> Open: A trial request fails —<br/>dependency still unhealthy
    Closed --> Closed: Calls pass through normally
    Open --> Open: Calls fail FAST, without<br/>even attempting the dependency
```

**Why "fail fast without even attempting the call" (the `Open` state) is the entire point:** without a circuit breaker, every request to an already-struggling downstream dependency (say, a specific bank's UPI adapter, Part 9.2) still waits out its full timeout before failing — which means a struggling dependency doesn't just fail its own calls, it also ties up threads/connections in the *calling* service until each one individually times out, potentially cascading the outage into a service that was otherwise perfectly healthy. `Open` skips the wait entirely: once the failure threshold trips, calls fail immediately, protecting the caller's own resources while the dependency recovers on its own schedule. `HalfOpen` is what prevents the breaker from either reopening forever on a dependency that's actually already recovered, or slamming a still-recovering dependency with full traffic the instant the cooldown ends — a small number of trial requests answer "is it actually better now?" before committing to `Closed` again.

**This isn't optional engineering nicety for a PA specifically [REGULATORY — verify current text directly at rbi.org.in before citing]:** business continuity planning and disaster recovery are explicit obligations under the RBI Payment Aggregator framework (Part 3.2, Part 30's matrix), not just good practice — an authorized PA is expected to maintain a board-approved BCP/DR policy and undergo periodic information-systems/cybersecurity audits, with results reportable to RBI. A PAPG's DR posture is therefore something an auditor can ask to see documented evidence of, not just something an SRE team privately maintains for its own operational comfort.

**A separate, harder deadline sits on top of all this: CERT-In's 6-hour incident reporting mandate [REGULATORY — verify current text directly at cert-in.org.in before citing]:** issued under Section 70B of the Information Technology Act, 2000 (in effect since 27 June 2022), CERT-In's directions require reporting certain categories of cybersecurity incidents **within 6 hours of noticing them** — not 6 business hours, and not "once the postmortem is done." The 6-hour clock starts the moment the incident comes to the organization's attention, regardless of when the underlying attack actually occurred or whether the investigation is finished. The reportable-incident list (20 defined categories, including data breaches, ransomware, identity theft, denial-of-service attacks, and supply-chain compromise) explicitly includes incidents affecting digital payment systems, so this applies directly to a PAPG, separate from and in addition to any RBI-specific incident reporting.

**Two easily-missed obligations that come bundled with the same directions, beyond the 6-hour clock itself:**
1. **180-day log retention, within Indian jurisdiction.** ICT system logs must be securely maintained for a rolling 180 days, on systems located in India — the same data-residency principle Part 9.9 covers for payment data specifically, applied here to security/audit logs.
2. **Synchronized system clocks.** All relevant systems must synchronize their clocks against the National Informatics Centre's (NIC) or National Physical Laboratory's (NPL) time servers — directly relevant to Part 8, scenario 17's warning about clock/timezone bugs, except here it's a compliance requirement, not just good engineering hygiene.

Practically, this means a PAPG's incident-response runbook (Part 13.2's observability feeds directly into this) needs a pre-built path to *file* a CERT-In report within the window, a designated Point of Contact already on record with CERT-In, and log pipelines that already satisfy the retention/residency/clock-sync rules *before* an incident happens — realizing at hour 5 that "we should probably tell someone, and also our logs don't go back far enough" is itself a failure mode, compounding the original incident with a compliance gap. **Non-compliance carries real but modest penalties** — up to one year's imprisonment and/or a fine of up to **₹1 lakh** under Section 70B(7) (this is meaningfully smaller than some secondary sources report, which sometimes conflate it with penalty figures from other IT Act provisions — verify the exact figure against the Act's own text before citing it anywhere that matters) — but the reputational and regulatory-relationship cost of a missed 6-hour window, on top of RBI's own separate incident-reporting expectations for an authorized PA, is typically far larger than the statutory fine itself.

## 13.2 Observability: How You Actually Know the System Is Healthy

Reliability engineering (13.1) is about *what the system should do* when something fails. Observability is a different, equally essential question: **how do the humans running the system actually find out something is wrong, and figure out why, fast enough to matter?** A perfectly resilient system nobody can see into is still operationally dangerous — a slow leak or a creeping error rate can go unnoticed for days without it.

| Concept | Explanation |
|---|---|
| **Logs** | Timestamped, structured records of discrete events ("payment `pay_x9y8z7` transitioned INITIATED → SUCCESS"). The most granular signal, and usually the first place an engineer looks when investigating one specific transaction. |
| **Metrics** | Numeric measurements aggregated over time (requests/sec, P99 latency, error rate, queue depth). Cheap to store and graph over long periods — the right tool for "is this normal?" questions, not "what exactly happened to this one transaction?" questions. |
| **Traces** | The path a single request took across multiple services, with timing for each hop **[TECHNICAL]**. Essential in a microservices architecture (Part 9.8) where one customer-facing request might touch five internal services — a trace shows you which one was actually slow. |
| **Alerts** | Automated notifications triggered when a metric crosses a defined threshold (e.g., error rate > 1% for 5 minutes) — the mechanism that turns "the dashboard would have shown this" into "someone got paged." |
| **Dashboards** | Curated visual views of key metrics, built for humans to scan quickly during an incident or a routine health check. |
| **Correlation ID** | A unique identifier generated at the start of a request and passed through every service and log line it touches, so an engineer can pull every log line related to one specific customer request across the entire system, instantly. |
| **Transaction ID** | The payment-domain-specific version of a correlation ID — every log line, event, and ledger entry related to one payment should be searchable by its `payment_id`, end to end. |
| **Distributed Tracing** | The practice of actually collecting and visualizing traces (above) across a whole system, usually via a shared tracing standard **[TECHNICAL]** so every service, regardless of which team wrote it, participates in the same trace. |

**Representative tooling [INDUSTRY — reasonable common choices, not the only valid ones]:** Prometheus (metrics collection) + Grafana (dashboards/alerting) is an extremely common open-source pairing; OpenTelemetry is the current, vendor-neutral standard for generating traces and metrics in application code; the ELK stack (Elasticsearch, Logstash, Kibana) or OpenSearch are common choices for searchable log aggregation; every major cloud provider also offers an integrated, managed equivalent (Part 9.9).

**What specifically to monitor in a PAPG (not just "monitor everything"):**
- Payment success/failure/pending rate, broken down **by payment method** — a UPI-specific outage looks completely different from a card-specific one, and an aggregate "success rate" metric can hide either.
- P50/P95/P99 latency for payment initiation and for each bank/network adapter individually (Part 14) — a single slow adapter should be visible on its own, not averaged away.
- Webhook delivery success rate and retry queue depth (Part 7.7) — a growing retry queue is an early warning a merchant integration (or the dispatcher itself) is unhealthy.
- Reconciliation mismatch count per run (Part 15) — a sudden spike here is one of the highest-signal indicators something upstream is silently wrong.
- Ledger balance invariant (`sum(debits) == sum(credits)`, Part 21) — ideally checked continuously, not only during a manual audit.

---
