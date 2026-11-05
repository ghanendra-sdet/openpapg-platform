# PART 9 — Technology Stack Blueprint

For every technology below: what it is, why it exists, where it's used in a PAPG, alternatives, pros/cons, and when (not) to use it. **No single stack is declared "the only correct one"** — the right choice depends on team skills, existing infrastructure, and scale requirements.

## 9.1 Frontend

| Option | What/Why | Where Used in PAPG | When to Use | When Not To |
|---|---|---|---|---|
| **React** | A component-based JavaScript UI library; huge ecosystem | Merchant dashboard, checkout UI | Default choice for most teams given ecosystem size and hiring pool | If your team is already deeply invested in another framework with no strong reason to switch |
| **Next.js** | A React framework adding server-side rendering, routing, and API routes | Public-facing checkout pages (SSR improves load speed and SEO) | When you need fast initial page loads and some server-rendered pages | Purely internal dashboards where SSR/SEO benefits don't matter as much |
| **TypeScript** | JavaScript with static types **[TECHNICAL]** | Everywhere in the frontend (and increasingly backend too) | Almost always, in a financial product — type safety catches a large class of bugs before runtime | Very small, throwaway prototypes where the setup overhead isn't worth it |
| **State Management** (e.g., a library like Redux/Zustand, or React's built-in Context) | Keeps UI state (what's on screen, form data) predictable and centralized | Managing checkout flow state, dashboard filters | Once app state gets complex enough that prop-drilling becomes painful | Very simple pages where local component state is enough |
| **Design System** | A shared, consistent set of UI components and styles | Consistent look across dashboard, checkout, admin console | Any product with more than a couple of screens | — |

## 9.2 Backend

| Option | Strengths | Typical Fit |
|---|---|---|
| **Java + Spring Boot** | Mature, strongly typed, huge enterprise/fintech track record, strong transactional/ORM tooling | Large teams, regulated environments, long-lived systems where stability and hiring depth matter |
| **Node.js + TypeScript** | Fast to develop in, same language as frontend, huge package ecosystem | Teams wanting one language across the stack, I/O-heavy services |
| **Go** | Excellent performance, simple concurrency model, small memory footprint | High-throughput services (e.g., the core payment-processing hot path) where raw performance matters most |
| **Python** | Fast to write, huge ecosystem for data/ML | Fraud/risk scoring services, internal tooling, reporting — less commonly the core transactional payment engine due to typically lower raw throughput per instance |

**[DESIGN CHOICE]** A real PAPG can legitimately mix languages by service — e.g., Java/Spring Boot for the core ledger and payment engine (transactional strength), Go for a high-throughput webhook dispatcher, Python for a fraud-scoring service. This is normal in microservice architectures; it is not automatically "over-engineering" as long as each choice is deliberate.

### The Bank Adapter Pattern

Several later parts of this guide (2.6, 17.3, 17.5, 30) refer to "the bank-adapter layer" as if it's already been defined — this is where it actually is. Regardless of which language(s) a PAPG picks from the table above, the code that talks to each *external* bank/network (NPCI's UPI switch, a specific card network, a specific bank's own NEFT/RTGS interface) should sit behind a **bank adapter** — one implementation per rail/bank, all conforming to the same small internal interface, so the core payment-processing module (Part 7.4) calls one consistent contract and never contains bank-specific branching logic itself.

```mermaid
flowchart TD
    Core["Core Payment Processing<br/>(Part 7.4) — calls one interface"]
    Core --> IFace{{"BankAdapter interface:<br/>authorize() / capture() / checkStatus() / refund()"}}
    IFace --> UPIAdapter["UPI Adapter<br/>(NPCI switch specifics)"]
    IFace --> CardAdapter["Card Network Adapter<br/>(ISO 8583 specifics, Part 17.5)"]
    IFace --> NEFTAdapter["NEFT/RTGS Adapter<br/>(ISO 20022 fields, Part 17.4)"]
    IFace --> WalletAdapter["Wallet Provider Adapter"]
```

**Why this earns its own name, not just "an integration":** every rail genuinely behaves differently underneath — UPI's real-time push flow, a card's five-stage authorize/capture/clear/settle chain (Part 7.5), NEFT's batch timing (Part 2.6) — and each speaks a different wire format (ISO 8583 for cards, increasingly ISO 20022 for bank transfers — Part 17.5). A bank adapter's whole job is absorbing that mess internally and presenting the same small, predictable interface outward, so a bug in one adapter can't leak bank-specific assumptions into the core engine, and adding a new bank/rail later means writing one new adapter, not touching the core engine at all.

| Belongs inside the adapter | Stays in the core engine, shared by every adapter |
|---|---|
| The specific wire format (ISO 8583 bitmap fields, ISO 20022 XML tags, a bank's own proprietary REST shape) | The payment state machine (Part 5) — every adapter reports back into the *same* small set of states |
| Rail-specific timeout/retry tuning (NEFT's batch-aware patience vs. IMPS's near-instant expectations, Part 2.6) | The idempotency-key logic (Part 5.5) — implemented once, used by every adapter |
| Credential/certificate management for that specific bank connection | Ledger writes (Part 21) — every adapter's result flows through one ledger-writing path, never its own |

## 9.3 API Layer

| Concept | Explanation |
|---|---|
| **REST** | The dominant API style for PAPG platforms — resources (`/payments`, `/refunds`) manipulated via standard HTTP verbs. Simple, cacheable, universally understood. |
| **GraphQL** | A query language letting clients request exactly the fields they need in one call. Useful for complex dashboards fetching many related entities at once; less common for the core payment-processing APIs themselves. |
| **Webhooks** | Outbound, server-to-server notifications (Part 7.7). |
| **API Gateway** | A single entry point that handles routing, authentication, and rate limiting before requests reach internal services **[TECHNICAL]**. |
| **Authentication** | API keys (simple, common for server-to-server merchant integration) or OAuth 2.0 (more complex, better for delegated/third-party access). |
| **Rate Limiting** | Capping how many requests a client can make in a time window, to protect the system from abuse or accidental overload. |
| **Idempotency** | Covered in depth in Part 5.5. |
| **Versioning** | Changing an API without breaking existing integrations — commonly via a version in the URL (`/v1/payments`) or a header. |
| **Request Validation** | Rejecting malformed requests (wrong types, missing required fields, invalid enum values) before they reach business logic. |
| **Response Standards** | Consistent success/error shapes across every endpoint, so client code can handle errors generically. |

## 9.4 Databases

| Concept | Explanation |
|---|---|
| **PostgreSQL / MySQL** | Relational databases with strong ACID guarantees **[TECHNICAL]** — the standard choice for the core transactional/ledger data in a payments system, because financial records need strict consistency. |
| **MongoDB** | A document database — flexible schema, good for less strictly structured data (e.g., raw webhook payload archives, logs), generally **not** the right primary store for the ledger itself, where strict relational integrity matters more than schema flexibility. |
| **Redis** | An in-memory key-value store — covered fully in 9.5 (Caching). |
| **Read Replicas** | Copies of the database used to serve read-heavy traffic (like reporting) without slowing down the primary write path. |
| **Sharding** | Splitting one large database across multiple physical databases (e.g., by merchant ID range) once a single database instance can no longer handle the load. |
| **Partitioning** | Splitting one large table into smaller physical pieces (e.g., transactions partitioned by month) for performance and easier archival, usually within a single database instance — a step before full sharding is needed. |
| **Indexing** | Data structures that let the database find rows quickly without scanning the entire table — essential on columns like transaction ID, merchant ID, and status. |
| **ACID** | **A**tomicity, **C**onsistency, **I**solation, **D**urability — the guarantee that a transaction either fully happens or doesn't happen at all, and that concurrent transactions don't corrupt each other **[TECHNICAL]**. |
| **Isolation Levels** | How strictly the database prevents concurrent transactions from seeing each other's uncommitted changes — payment ledgers typically need a stricter isolation level than a typical CRUD app, to avoid subtle race-condition bugs. |

**Why strong transactional guarantees matter here specifically:** if a ledger write and a payment-status update aren't part of the same atomic transaction, a crash between the two could leave the system in a state where money "moved" but the ledger doesn't show it, or vice versa. This is exactly the class of bug that turns into unexplainable financial discrepancies months later.

## 9.5 Caching

| Concept | Explanation |
|---|---|
| **Redis** | The standard in-memory cache/store for this domain **[INDUSTRY]**. |
| **Cache-Aside** | The application checks the cache first; on a miss, reads from the database and populates the cache. The most common pattern. |
| **Write-Through** | Writes go to the cache and the database together, keeping them always in sync at the cost of slightly slower writes. |
| **Write-Behind** | Writes go to the cache immediately and to the database asynchronously later — faster, but risks data loss if the cache fails before the write reaches the database; rarely appropriate for financial data. |
| **TTL** | Time-To-Live — how long a cached value is considered valid before it must be refreshed. |
| **Cache Invalidation** | Explicitly removing/updating a cached value when the underlying data changes (e.g., a merchant's fee configuration is updated). |
| **Distributed Locks** | Using Redis (or similar) to ensure only one process across a whole cluster performs a given critical operation at a time (Part 5.5). |
| **What Should NOT Be Cached** | The current, authoritative status of a payment mid-flight. Caching a stale "PENDING" when the real status has already resolved to "SUCCESS" is a dangerous class of bug — always read the source of truth for anything about to trigger a financial action. |

## 9.6 Messaging & Event-Driven Architecture

| Concept | Explanation |
|---|---|
| **Kafka** | A high-throughput distributed event log **[TECHNICAL]** — well suited to PAPG's need for durable, replayable event streams (e.g., every payment state change as an event other services can consume). |
| **RabbitMQ** | A more traditional message broker, strong at complex routing patterns, often simpler to operate at moderate scale than Kafka. |
| **Pub/Sub** | The general pattern: publishers emit events without knowing who's listening; subscribers consume what they care about. |
| **Consumer Groups** | Multiple instances of a service sharing the work of consuming a stream, each message processed by only one instance in the group. |
| **Partitions** | How a topic/stream is split for parallelism — messages with the same key (e.g., the same transaction ID) typically go to the same partition to preserve their relative order. |
| **Ordering** | Guaranteed only *within* a partition, not globally across an entire topic — a design detail that matters a lot for transaction event streams. |
| **At-Least-Once Delivery** | The realistic guarantee most systems provide — a message might be delivered more than once, so consumers must be idempotent (Part 5.5) rather than assuming exactly-once. |
| **"Exactly-Once" Claims** | Some systems advertise exactly-once semantics, but in practice this usually means "effectively-once *if* your consumer logic is also idempotent" — never design as if duplicate delivery is impossible. |
| **Dead-Letter Queues** | A holding area for messages that repeatedly fail processing, so they're not lost and not endlessly retried in a tight loop, and can be manually investigated. |
| **Retry Queues** | A queue with a delay, used to retry failed processing after a backoff period rather than immediately. |

## 9.7 Load Balancing

| Concept | Explanation |
|---|---|
| **Layer 4** | Balances traffic based on network-level info (IP, port) — fast, less "aware" of the actual HTTP request. |
| **Layer 7** | Balances based on the actual HTTP request content (path, headers) — allows smarter routing (e.g., sending `/payments/*` to one service group and `/reports/*` to another). |
| **NGINX** | A widely used software load balancer / reverse proxy. |
| **Cloud Load Balancers** | Managed equivalents from AWS/Azure/GCP, removing the need to run and patch your own. |
| **Reverse Proxy** | Sits in front of your services, forwarding client requests to the right backend instance. |
| **Health Checks** | The load balancer periodically checks each instance is actually healthy before routing traffic to it, and stops routing to unhealthy ones. |
| **Sticky Sessions** | Routing a given client's requests to the same backend instance repeatedly — generally best avoided for a payment API, since it works against horizontal scalability; keep services **stateless** instead (below). |
| **Stateless Services** | Services that don't rely on any request "remembering" a specific server instance — all needed state lives in the shared database/cache, so any instance can handle any request. This is what makes horizontal scaling and failover actually work cleanly. |
| **Failover** | Automatically routing around a failed instance/region. |

## 9.8 Server / Infrastructure

| Concept | Explanation |
|---|---|
| **Linux** | The near-universal OS for backend infrastructure. |
| **Virtual Machines** | Full, isolated virtual computers running on shared physical hardware. |
| **Containers (Docker)** | A lighter-weight way to package an application with everything it needs to run, consistently, anywhere **[TECHNICAL]**. |
| **Kubernetes** | An orchestration system that runs, scales, and self-heals containerized services across a cluster of machines. |
| **Autoscaling** | Automatically adding/removing service instances based on load. |
| **Service Discovery** | How services find each other's network addresses dynamically, since containers/instances come and go. |
| **Ingress** | The entry point that routes external traffic into a Kubernetes cluster. |
| **DNS** | Translates domain names to IP addresses. |
| **CDN** | A geographically distributed cache for static content (checkout page assets, logos) — reduces latency for users far from your primary servers. |
| **Object Storage** | Storage for files (documents, reports, logs) not suited to a relational database — e.g., AWS S3-style storage. |

## 9.9 Cloud (AWS / Azure / GCP — Equivalent Concepts)

| Concept | AWS | Azure | GCP |
|---|---|---|---|
| Compute (VMs) | EC2 | Virtual Machines | Compute Engine |
| Managed Kubernetes | EKS | AKS | GKE |
| Managed Relational DB | RDS | Azure SQL / Azure DB for PostgreSQL | Cloud SQL |
| Managed Redis | ElastiCache | Azure Cache for Redis | Memorystore |
| Load Balancer | ELB/ALB | Azure Load Balancer | Cloud Load Balancing |
| Object Storage | S3 | Blob Storage | Cloud Storage |
| Secrets Management | Secrets Manager | Key Vault | Secret Manager |
| Messaging | SQS / MSK (Kafka) | Service Bus / Event Hubs | Pub/Sub |
| Monitoring | CloudWatch | Azure Monitor | Cloud Monitoring |

**[DESIGN CHOICE]** No cloud provider is objectively "correct" for every team — the right choice usually comes down to existing team expertise, pricing negotiated at your organization's scale, and specific managed-service maturity you need.

**Data residency is not optional for any of the above [REGULATORY — verify current text directly at rbi.org.in before citing]:** RBI's Storage of Payment System Data requirements (in force since 2018) mandate that the *entire* data relating to a payment system — end-to-end transaction details, payment-sensitive data, payment credentials, and the data within payment messages — be stored only on systems located in India, for every authorized Payment System Operator. This applies regardless of which row of the table above you pick: choosing "AWS" or "GCP" is not itself compliant or non-compliant, but choosing a *region outside India* to host any of this data is a direct violation, independent of which cloud provider it is. A PAPG's infrastructure-as-code (Part 10.2) should make the India-region constraint structural — e.g., enforced at the Terraform/account-policy level — rather than a convention individual engineers are trusted to remember.

## 9.10 Worked Example: One Coherent Stack, Justified Choice by Choice [ILLUSTRATIVE]

Sections 9.1–9.9 deliberately avoided declaring one "correct" stack. Part 27's own learning exercise for this material asks you to pick a stack for a hypothetical small team and justify it — here's one reasonable answer, worked through end to end, so the exercise has a worked example to compare against rather than a blank page.

**Scenario:** a 12-engineer team building OpenPAPG's first production version, targeting UPI and cards at moderate volume (low hundreds of TPS at launch), with two backend engineers who've spent the last four years in Java/Spring Boot, no dedicated SRE yet, and a mandate to be RBI-compliant from day one.

| Layer | Choice | Why This Team, Specifically |
|---|---|---|
| **Core ledger + payment engine** (9.2) | Java + Spring Boot | The team's existing depth is here — for the single component where a subtle transactional bug is most expensive (Part 21.1), betting on unfamiliar tooling *and* the hardest problem in the system at the same time is the wrong place to take a learning risk. |
| **Webhook dispatcher** (7.7, 9.6) | Go | A comparatively simple, high-throughput, I/O-bound service — a good candidate for the team's *next* language investment, but low-risk enough to learn on since a webhook dispatcher bug degrades gracefully (retries, Part 7.7) rather than corrupting a ledger. |
| **Fraud/risk scoring** (7.11) | Python | Not because the team knows Python better, but because the ecosystem for scoring/ML tooling makes iterating on risk rules meaningfully faster — a deliberate exception to "use what the team knows," justified by the specific job, not by default. |
| **Frontend** (9.1) | React + Next.js + TypeScript | SSR matters for the public checkout page's load speed (directly affects conversion); TypeScript matters because a payment-adjacent frontend benefits from the same type-safety argument as the backend. |
| **Database** (9.4) | PostgreSQL | Strong ACID guarantees for the ledger, mature tooling, and — practically — more available hiring candidates with production Postgres experience than several alternatives, which matters for a 12-person team that will need to grow. |
| **Cloud** (9.9) | Whichever provider has an India region the team can commit to structurally (Terraform-enforced) — the provider name matters far less than getting the residency constraint right | Avoids treating "which cloud" as the interesting decision when the data-residency constraint is the one that actually carries legal weight. |

**The point of walking through this, deliberately:** none of these choices are "the" right answer — a team with five years of Node.js depth and zero Java engineers should reasonably land somewhere else entirely for the core ledger, for exactly the same underlying reasoning (play the highest-stakes component to the team's existing strength). The reasoning pattern — *match the riskiest component to your deepest existing skill, and treat any deviation from that as something that needs its own explicit justification* — is the actual transferable lesson, not the specific technology names in the table.

---
