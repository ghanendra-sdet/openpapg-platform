# PART 24 — Complete Sample Architecture

```text
                              INTERNET
                                 │
                                 ▼
                            CDN / WAF
                                 │
                                 ▼
                          Load Balancer
                                 │
                ┌────────────────┴────────────────┐
                ▼                                  ▼
           API Gateway                      Web Application
        (auth, rate limiting)              (checkout, dashboard)
                │
                ▼
          Authentication Service
                │
                ▼
           Payment Service
                │
      ┌─────────┼──────────┐
      ▼         ▼          ▼
   Ledger     Risk      Webhook
  Service    Service   Dispatcher
      │         │          │
      └─────────┼──────────┘
                 ▼
              Event Bus (Kafka)
                 │
      ┌──────────┼───────────┐
      ▼          ▼           ▼
 Settlement  Reconciliation  Reporting
   Service      Service       Service
      │
      ▼
 Databases (Postgres) / Cache (Redis) / Object Storage
```

<div class="diagram-block">
  <img src="../assets/images/pg_enterprise_animated_architecture.svg" alt="Animated enterprise-level PAPG architecture diagram" loading="lazy">
  <p class="diagram-caption">The same architecture, animated, showing data flow direction between components. <a href="../assets/images/pg_enterprise_animated_architecture.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

<div class="diagram-block">
  <img src="../assets/images/pg_microservices_system_architecture_animated.svg" alt="Animated microservices breakdown diagram" loading="lazy">
  <p class="diagram-caption">A closer look at the microservice boundaries themselves. <a href="../assets/images/pg_microservices_system_architecture_animated.svg" target="_blank" rel="noopener">Open full size ↗</a></p>
</div>

**Component-by-component explanation:**
- **CDN/WAF:** Serves static assets fast and filters obviously malicious traffic before it reaches your infrastructure.
- **Load Balancer:** Distributes traffic across healthy instances (Part 9.7).
- **API Gateway:** Single entry point enforcing authentication and rate limits before anything reaches internal services (Part 9.3).
- **Authentication Service:** Verifies identity for both merchant-side and internal users (Part 7.3).
- **Payment Service:** The core orchestrator — implements the state machine (Part 5) and drives the payment lifecycle (Part 4).
- **Ledger Service:** Records every financial movement immutably (Part 21).
- **Risk Service:** Scores transactions in real time (Part 7.11).
- **Webhook Dispatcher:** Delivers async notifications to merchants (Part 7.7).
- **Event Bus:** Decouples services — the Payment Service doesn't need to know who's listening for its events, it just publishes them (Part 9.6).
- **Settlement / Reconciliation / Reporting Services:** Consume events asynchronously to do their respective jobs without slowing down the real-time payment path.
- **Databases/Cache/Storage:** The persistence layer underneath everything (Part 9.4, 9.5).

---
