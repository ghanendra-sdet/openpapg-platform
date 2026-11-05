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

### Worked Example: One Payment, Traced Through Every Box Above, With Realistic Timing

The component list above describes each box statically. Here's the same architecture with one real-feeling request moving through it — a ₹2,199 card payment — so the static diagram and the dynamic request path are visibly the same thing, viewed two ways.

```mermaid
sequenceDiagram
    actor Customer
    participant CDN as CDN/WAF
    participant LB as Load Balancer
    participant GW as API Gateway
    participant Auth as Auth Service
    participant Pay as Payment Service
    participant Ledger
    participant Risk
    participant Bus as Event Bus
    participant Settle as Settlement Service

    Customer->>CDN: Loads checkout page (~40ms)
    CDN->>LB: Static assets served from edge; API calls forwarded
    LB->>GW: Routes POST /v1/payments (Part 18.2)
    GW->>Auth: Validates API key (~5ms, Part 9.3)
    GW->>Pay: Forwards authenticated request
    Pay->>Risk: Real-time score request (Part 7.11, ~15ms)
    Risk-->>Pay: APPROVE
    Pay->>Pay: Routes to card adapter (Part 9.2), runs 3DS (Part 7.5)
    Pay->>Ledger: Writes debit/credit pair on authorization (Part 21.4)
    Pay->>Bus: Publishes payment.success event (Part 9.6)
    Bus->>Settle: Consumed asynchronously — does NOT block the response
    Pay-->>Customer: Response + webhook, ~1.8s total from tap to confirmation
    Note over Settle: Settlement doesn't run now — it runs<br/>on its own batch schedule, next business day (Part 16)
```

**What this diagram makes visible that the static component list doesn't:** everything up to and including the Ledger write and the Event Bus publish happens on the **synchronous, customer-waiting path** — roughly 1.8 seconds, start to finish. Settlement, reconciliation, and reporting are drawn as consumers of the *same* event, but running completely off to the side, on their own schedule, exactly matching Part 4.1.1's message-flow-vs-money-flow distinction: the customer's 1.8-second experience is the message flow; the settlement service picking up that event hours or a day later is the money flow actually catching up.

## 24.1 The Whole Guide, as One Map

Every part of this guide is really a close-up of one piece of the diagram below. If you've read the whole thing, this is the picture all of it was zooming into — the same map Part 1.4 promised at the very start, now with every layer filled in.

```mermaid
flowchart TD
    Customer([Customer]) --> Merchant[Merchant App/Site]
    Merchant --> Frontend["Frontend: SDK / Hosted Checkout<br/>(Part 19)"]
    Frontend --> Gateway["API Gateway<br/>(Part 9.3)"]
    Gateway --> Orchestration["Payment Orchestration<br/>(Part 5, Part 7.4)"]
    Orchestration --> Risk["Risk / Fraud Engine<br/>(Part 7.11)"]
    Risk -->|APPROVE| Methods
    Risk -->|BLOCK| Blocked([Payment blocked — Part 7.11])

    subgraph Methods["Payment Method (Part 7.5, Part 2.6)"]
        direction LR
        UPI[UPI] 
        Cards[Cards]
        NB[Net Banking]
        IMPS[IMPS]
        NEFT[NEFT]
        RTGS[RTGS]
    end

    Methods --> External["External Payment Ecosystem<br/>NPCI / Card Networks / Banks<br/>(Part 2)"]
    External --> Processing["Transaction Processing<br/>State Machine (Part 5)"]
    Processing --> Ledger["Ledger<br/>(Part 21)"]
    Ledger --> RRD["Refund / Reversal / Dispute<br/>(Part 7.6, 7.12)"]
    Ledger --> Settlement["Settlement<br/>(Part 16)"]
    Settlement --> Reconciliation["Reconciliation<br/>(Part 15)"]
    Reconciliation --> Reporting["Merchant Reporting<br/>(Part 7.13, 19)"]
    Processing -.webhook.-> Merchant
    Ledger --> Monitoring["Monitoring / Audit / Compliance<br/>(Part 12, 13, 30)"]
```

<div class="diagram-legend"><strong>Legend:</strong> solid arrow = request/data moving forward in the main flow. Dashed arrow = an asynchronous callback (the webhook, firing independently of the main flow's own progress). Every box name links to the Part that covers it — this diagram is intentionally a map, not a replacement for reading those parts.</div>

**How to use this map:** if you're not sure which part of the guide explains something you're building, find it on this diagram first — every box names the Part that covers it in depth. This is deliberately the *last* diagram in the guide's architecture section, not the first, because it only actually makes sense once every piece it references has already been explained on its own.

---
