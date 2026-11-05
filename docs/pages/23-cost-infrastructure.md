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

## How Each Driver Actually Scales — Not Just What Drives It [ILLUSTRATIVE — relative growth *patterns* only; never treat the shapes below as real figures]

Naming a cost driver (the table above) answers "what." It doesn't answer the more useful budgeting question: does this cost grow *with traffic*, and if so, how? Three genuinely different growth shapes hide inside that one question:

| Growth Shape | What It Means | Which Drivers Actually Behave This Way |
|---|---|---|
| **Roughly linear with TPS** | Double the traffic, roughly double the cost | Compute (Part 9.8) — until autoscaling limits force a jump to a bigger instance tier, at which point it briefly behaves like the step-function shape below |
| **Superlinear — grows faster than traffic, and never plateaus even if traffic does** | Cost keeps climbing even after transaction *volume* flattens out | **Database/ledger storage** (Part 9.4) — financial retention rules mean old data mostly can't be deleted, so storage cost is closer to *cumulative* transaction count than *current* TPS; **logging** (Part 13.2) — cost scales with request volume *and* with how many fields get logged per request, so a well-meaning "let's add more debug detail" change multiplies the existing volume-driven cost rather than adding to it linearly |
| **Step-function — flat, then a sudden jump at a threshold** | Cost doesn't move for a while, then jumps discretely | **Kubernetes cluster overhead** (Part 9.8) — cost is roughly flat within a node-pool size, then jumps when a new node is added; **many security/compliance tooling tiers** (Part 12) — often priced in fixed tiers rather than metered by usage, flat until a volume threshold forces an upgrade to the next tier |

**Why this distinction matters more than the driver list alone:** a team that budgets by assuming "cost roughly tracks TPS" will be blindsided specifically by database and logging costs, because neither one actually behaves that way — both can keep climbing even in a month where transaction volume is flat, simply because retained historical data and log volume are both still accumulating. This is the same "cost doesn't reset just because traffic did" pattern behind Part 23's own general principle above — it's just now visible as a growth *shape* difference, not only a naming difference.

---
