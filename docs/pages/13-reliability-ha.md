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

**This isn't optional engineering nicety for a PA specifically [REGULATORY — verify current text directly at rbi.org.in before citing]:** business continuity planning and disaster recovery are explicit obligations under the RBI Payment Aggregator framework (Part 3.2, Part 30's matrix), not just good practice — an authorized PA is expected to maintain a board-approved BCP/DR policy and undergo periodic information-systems/cybersecurity audits, with results reportable to RBI. A PAPG's DR posture is therefore something an auditor can ask to see documented evidence of, not just something an SRE team privately maintains for its own operational comfort.

**A separate, harder deadline sits on top of all this: CERT-In's 6-hour incident reporting mandate [REGULATORY — verify current text directly at cert-in.org.in before citing]:** issued under Section 70B of the Information Technology Act, 2000, CERT-In's directions require reporting certain categories of cybersecurity incidents **within 6 hours of noticing them** — not 6 business hours, and not "once the postmortem is done." The reportable-incident list explicitly includes incidents affecting digital payment systems, so this applies directly to a PAPG, separate from and in addition to any RBI-specific incident reporting. Practically, this means a PAPG's incident-response runbook (Part 13.2's observability feeds directly into this) needs a pre-built path to *file* a CERT-In report within the window — realizing at hour 5 that "we should probably tell someone" with no prepared process is itself a failure mode. Non-compliance carries real penalties (reported as up to one year's imprisonment and/or a ₹1 crore fine under Section 70B(7)), independent of any RBI action on the same incident.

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
