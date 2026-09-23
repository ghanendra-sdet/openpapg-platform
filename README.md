# OpenPAPG Platform

A generic, from-scratch **Payment Aggregator / Payment Gateway (PAPG)** product build — the
actual codebase, not just documentation.

## Relationship to the research guide

The design, architecture, and roadmap this codebase follows are documented in a companion
private repo: [`papg-master-guide`](https://github.com/ghanendra-sdet/papg-master-guide) — a
complete PAPG knowledge base covering the Indian payment ecosystem, product modules, API design,
database/ledger design, security, QA/SDET strategy, and a phase-by-phase development roadmap
(see `30-Development-Roadmap.md` and `36-Product-Building-Roadmap.md` there).

This repo is where that roadmap gets implemented.

## Status

🚧 Not started yet — this is the empty starting point. Tech stack, module scope for Phase 1,
and initial architecture are still to be decided.

## Scope (non-negotiable from day one)

- **Generic and independent.** No proprietary company names, internal services, or confidential
  business logic — same rule the research guide follows.
- **Educational/portfolio project, not a production financial system.** It will not hold or move
  real customer funds. This distinction should stay explicit everywhere it matters (README,
  onboarding docs, code comments where relevant) as the project grows.
