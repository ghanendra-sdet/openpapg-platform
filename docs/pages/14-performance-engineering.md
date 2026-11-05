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

## 14.4 Worked Example: Reading a Stress Test's Results to Find the Real Bottleneck [ILLUSTRATIVE]

Section 14.3 describes *what to do* when stress-testing toward a target. Here's what the actual output looks like, and how to read it — a stress test ramping the payment-initiation service from 100 to 600 TPS in steps:

| TPS | P50 Latency | P99 Latency | Error Rate | DB Connection Pool Usage |
|---|---|---|---|---|
| 100 | 45ms | 120ms | 0.0% | 12% |
| 200 | 48ms | 135ms | 0.0% | 24% |
| 300 | 52ms | 160ms | 0.0% | 38% |
| 400 | 61ms | 310ms | 0.1% | 71% |
| 500 | 89ms | 1,450ms | 2.3% | 98% |
| 600 | 210ms | timeout | 18.7% | 100% |

**How to actually read this table, not just glance at the last row:** P50 latency stays boring and flat from 100–400 TPS — the median request barely notices the load increasing. **P99 latency is where the story is** — it's already climbing steadily by 400 TPS (310ms, nearly triple the 100-TPS figure) while P50 still looks fine, and it's the *DB Connection Pool Usage* column that explains why: the pool crosses 70% utilization at exactly the TPS where P99 starts visibly bending, and it saturates completely at 500–600 TPS, exactly where the error rate stops being a rounding error and becomes a real production incident.

**The actual conclusion this table supports:** this system's real, current capacity ceiling is **somewhere around 400–450 TPS**, not 600 — and the bottleneck is specifically the database connection pool, not CPU, not the network, not a downstream bank adapter (Part 9.2). The fix that follows from *this specific diagnosis* is increasing the connection pool size (or reducing per-request connection hold time) — a fix that would do nothing for a bottleneck that was actually CPU-bound, which is exactly why Part 14.3's advice to correlate the failure point against multiple resource metrics simultaneously matters more than just knowing the TPS number where things broke.

---
