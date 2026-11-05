# PART 10 — Complete DevOps Architecture

## 10.1 The Full Pipeline

```text
Developer
   ↓
Git (feature branch)
   ↓
Pull Request (code review)
   ↓
CI Pipeline triggers
   ↓
Build
   ↓
Unit Tests
   ↓
API Tests
   ↓
Security Scan (dependency + static analysis)
   ↓
Docker Image built
   ↓
Container Registry (image stored)
   ↓
Deployment triggered
   ↓
Kubernetes / VM (rolled out)
   ↓
Load Balancer (traffic gradually shifted)
   ↓
Production
```

**The "Security Scan" step above, expanded — this is where DevSecOps actually lives, not as one generic box:**

```mermaid
flowchart TD
    PR[Pull Request] --> CR[Code Review]
    CR --> UT[Unit Tests]
    UT --> SAST["SAST<br/>(static code analysis)"]
    SAST --> DEP["Dependency Scan<br/>(known-vulnerable packages)"]
    DEP --> SEC["Secret Scan<br/>(no keys/passwords committed)"]
    SEC --> Build[Build]
    Build --> IMG["Container Scan<br/>(image vulnerabilities)"]
    IMG --> IT[Integration Tests]
    IT --> Deploy[Deploy]
    Deploy --> Smoke["Smoke Tests"]
    Smoke --> Monitor[Monitoring]
    Monitor -->|regression detected| Rollback["Rollback<br/>(Part 10.2's Blue-Green/Canary)"]
```

<div class="diagram-legend">Each scan type catches a different class of problem a single "security scan" label would hide: SAST catches code-level flaws before anything runs; a dependency scan catches vulnerabilities you didn't write but pulled in; a secret scan catches committed credentials specifically (a different failure mode from either); a container scan catches vulnerabilities in the base image and OS packages, which neither of the above two touch.</div>

## 10.2 Every Component, Explained

| Component | Purpose |
|---|---|
| **Git / GitHub / GitLab** | Version control — every change is tracked, reviewable, and revertible. |
| **Jenkins / GitHub Actions** | CI/CD automation tools that run the pipeline above automatically on each code change. |
| **Docker** | Packages the application into a portable, consistent image. |
| **Kubernetes** | Runs and manages containers in production. |
| **Helm** | A packaging tool for Kubernetes configurations, making complex deployments reusable and versioned. |
| **Terraform** | Infrastructure-as-code — defines cloud infrastructure (servers, databases, networking) in version-controlled files instead of manual console clicks. |
| **Secrets Management** | Storing API keys, database passwords, and encryption keys securely (never in source code) — using a dedicated secrets service (Part 9.9). |
| **Environment Management** | Keeping dev, staging, and production configurations cleanly separated. |
| **Blue-Green Deployment** | Running two identical production environments; traffic switches entirely from the old ("blue") to the new ("green") version at once, allowing instant rollback by switching back. |
| **Canary Deployment** | Rolling out a new version to a small percentage of traffic first, watching for problems, then gradually increasing — safer than an all-at-once switch for high-stakes systems like payments. |
| **Rollback** | The ability to quickly revert to the previous known-good version if something goes wrong after deployment. |

**[INDUSTRY]** For a payments system specifically, canary deployment is generally preferred over an instant full cutover, because it limits the "blast radius" of any bug that slips through testing to a small fraction of real transactions rather than all of them.

## 10.3 A Canary Rollout, by the Actual Numbers [ILLUSTRATIVE]

"Canary deployment" as a one-line definition doesn't show what actually makes it safer. Here's a realistic rollout of a change to the payment-initiation service, with the numbers that make the safety argument concrete:

| Stage | Traffic to New Version | Duration | Automatic Gate to Proceed |
|---|---|---|---|
| **Canary** | 5% | 15 minutes | Error rate on the new version stays within a defined tolerance of the old version's baseline error rate (Part 13.2) — not zero errors, since some baseline failure rate is normal, but no meaningful *increase* |
| **Partial rollout** | 25% | 30 minutes | Same gate, now with enough volume to catch a rarer bug that 5% traffic might have missed entirely |
| **Majority rollout** | 75% | 30 minutes | Same gate, plus a check that P99 latency (Part 14.1) hasn't regressed |
| **Full rollout** | 100% | — | All gates passed at every prior stage |

**What "automatic gate" actually prevents:** suppose the new version has a subtle bug that fails 1 in 200 UPI payments specifically (a rate low enough to look like normal background noise in a small sample). At 5% traffic, this shows up as a barely-detectable blip. At 25% traffic — four times the sample size — the same underlying bug produces four times the absolute number of failures, which is exactly why the gate re-checks at every stage rather than only once at the start: **the statistical confidence to detect a subtle-but-real regression is a function of how much traffic has actually gone through the new version, not just how long it's been running.**

**Why this beats an instant 100% cutover for this specific domain:** if that same 1-in-200 bug shipped straight to 100% of traffic, roughly 0.5% of *all* payments during the incident window would fail — for a payments system processing real money, that's a meaningfully different blast radius than the same bug caught and rolled back at 5% traffic, where at most 0.25% of *that 5%* (i.e., 0.0125% of total traffic) was ever exposed.

## 10.4 Making the Data-Residency Rule Structural, Not a Convention [ILLUSTRATIVE]

Part 9.9 argued that RBI's India-data-residency requirement should be enforced at the infrastructure-as-code level, not left as something individual engineers are trusted to remember. Concretely, that means a policy check that runs as part of the CI/CD pipeline above (specifically inside the "Security Scan" stage from 10.1's diagram) and *fails the build* if it detects a resource being provisioned outside an approved region:

```text
policy "deny-non-india-region" {
  resource_types = ["database_instance", "object_storage_bucket", "compute_instance"]
  rule: region MUST be in ["ap-south-1", "<approved India region 2>"]
  on_violation: FAIL_BUILD  # not just WARN — a warning that's routinely ignored
                              # provides no real enforcement at all
}
```

**Why `FAIL_BUILD` and not `WARN`:** a warning is only as effective as the discipline of whoever reads the build log — exactly the "convention individual engineers are trusted to remember" failure mode this policy exists to remove. A failed build is something nobody can accidentally ship past, regardless of how rushed the deploy is — which is the entire point of moving a regulatory constraint (Part 9.9, Part 30) out of a wiki page and into something the pipeline itself refuses to violate.

---
