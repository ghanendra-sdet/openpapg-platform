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

---
