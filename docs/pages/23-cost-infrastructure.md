# PART 23 — Cost & Infrastructure Thinking

**[ILLUSTRATIVE ONLY — these are conceptual cost *drivers*, not real prices. Actual costs vary enormously by cloud provider, region, negotiated pricing, and scale, and change over time. Never treat any number below as a real quote.]**

| Cost Driver | Why It Grows |
|---|---|
| **Compute** | More transaction volume → more service instances needed |
| **Database** | Transaction/ledger data grows continuously and rarely shrinks; read replicas add cost linearly |
| **Storage** | Documents, logs, and archived records accumulate over time |
| **Network** | Data transfer between services/regions, and to end users |
| **Logs & Monitoring** | High-cardinality logging (e.g., logging every field of every request) can become surprisingly expensive at scale |
| **Kubernetes** | Cluster management overhead, plus the underlying compute it schedules |
| **Messaging (Kafka/RabbitMQ)** | Broker infrastructure scales with event volume and retention period |
| **CDN** | Scales with static asset traffic volume |
| **Security Services** | WAF, vulnerability scanning, secrets management, and audit tooling all typically carry their own cost |

**The general principle:** the two biggest, easiest-to-underestimate cost drivers in a payments system specifically tend to be (a) database costs, because financial data legally often can't simply be deleted after a short retention window, and (b) observability/logging costs, because payment systems need unusually thorough logging for both debugging and audit purposes.

---
