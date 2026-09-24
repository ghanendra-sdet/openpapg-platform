# PART 14 — Performance Engineering

## 14.1 Key Metrics

| Metric | Meaning |
|---|---|
| **TPS** | Transactions Per Second — the core payments-domain throughput metric. |
| **RPS** | Requests Per Second — broader, covers all API traffic, not just completed transactions. |
| **Latency** | How long a single request takes. |
| **P50 / P90 / P95 / P99** | Percentile latency — P99 means "99% of requests were faster than this value." **P99 matters more than average latency** in payments, because it represents your worst realistic customer experience, not your typical one. |
| **Throughput** | Total volume of work processed over time. |
| **Concurrency** | How many requests are being handled simultaneously. |
| **Connection Pools** | A managed, reusable set of database/network connections, avoiding the overhead of creating a new connection per request. |
| **Queue Depth** | How many items are waiting to be processed — a growing queue depth is an early warning sign of a system falling behind. |
| **Backpressure** | Deliberately slowing down or rejecting new work when the system is overloaded, rather than accepting more than it can handle and collapsing. |

## 14.2 Types of Performance Tests

| Test Type | Purpose |
|---|---|
| **Load Test** | Confirm the system handles its *expected* normal traffic correctly. |
| **Stress Test** | Push well beyond expected traffic to find the actual breaking point. |
| **Spike Test** | Sudden, sharp traffic increase (e.g., a flash sale) — tests how gracefully the system absorbs it. |
| **Soak Test** | Sustained load over a long period (hours), catching issues that only appear over time — memory leaks, slow connection-pool exhaustion. |
| **Capacity Test** | Determines the maximum sustainable throughput before performance degrades unacceptably. |

## 14.3 Answering the Real Questions

> **"Can this PAPG process 100 TPS?"**
Run a load test at 100 TPS sustained for a meaningful duration (not just a few seconds) and measure whether P95/P99 latency and error rate stay within your defined targets throughout.

> **"What happens at 500 TPS?"**
Run a stress test ramping toward 500 TPS. Watch which component degrades first (database connection pool exhaustion? a specific downstream bank adapter? CPU on a particular service?) — that component is your actual current bottleneck, not a guess.

> **"How do we identify the bottleneck?"**
Combine load testing with observability (Part 17): correlate the exact moment latency/errors spike with CPU, memory, database query time, queue depth, and connection pool usage on each individual service, to pinpoint which one saturates first.

**[INDUSTRY]** JMeter is a long-standing, widely used open-source tool for this kind of load testing; k6 and Locust are common modern alternatives, particularly popular with teams that prefer writing test scenarios as code.

---
