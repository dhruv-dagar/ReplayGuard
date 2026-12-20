# ReplayGuard build plan – WeMakeDevs Night Shift

Hackathon deadline: **Wed 23 Dec 2026, 11:59 PM IST**. Our target: **finished by 23 Dec, 11:59 AM IST**.

## What judges score (100)
| Points | Criterion | How ReplayGuard earns it |
|---|---|---|
| 25 | Tirion + SonarQube | Tirion builds every stage and is the repair worker at runtime; SonarQube gates both our main branch and every repair |
| 25 | Omega | Agent team with durable checkpoints, resume after crash, nightly schedule |
| 20 | Tools working together | Omega plans → Tirion repairs → SonarQube verifies → Omega retries or gives up |
| 20 | A real team would leave it running | No duplicate PRs, safe resume, Morning Report, regression memory |
| 10 | Demo video (≤3 min) | Failure → repair → evidence → PR, plus pull-the-plug |

## Qualification checklist
- [ ] Public repo, README explains the agents and how to run them
- [ ] SonarQube Cloud link, quality gate passing on `main`
- [ ] Timestamped run log: agents ran unattended for 6+ hours
- [ ] Pull-the-plug test: stop mid-run, restart, resumes from last saved step
- [ ] Demo video ≤3 minutes
- [ ] Tirion + Omega feedback form
- [ ] (Optional) X and LinkedIn posts before the deadline

## Stages
| Branch | Scope | Target (IST) |
|---|---|---|
| `stage-0-foundation` | Workspaces, TypeScript, Vitest, CI, SonarQube Cloud, Docker Compose, shared contracts | 17 Dec ✅ |
| `stage-1-replaymart` | Sample shop: products, orders, simulated payments, webhook ingestion, BullMQ workers, notifications – with planted reliability bugs | 20 Dec AM |
| `stage-2-experiments` | 6 experiments as repeatable invariant checks, Failure Replay bundles, reliability score | 20 Dec PM |
| `stage-3-omega-agents` | Omega agent team, checkpoints, resume, run log, pull-the-plug test | 21 Dec AM |
| `stage-4-repair-loop` | Tirion headless repair in a git worktree → rerun experiment → tests → SonarQube → protected-test check → retry/give up | 21 Dec PM |
| `stage-5-github-schedule` | Draft PRs via Octokit (no duplicates), nightly schedule, regression memory, Morning Report | 22 Dec AM |
| `stage-6-dashboard` | Overview + Morning Report, Live Agents (SSE), Failures + Replay, Repairs + evidence (one page if short on time) | 22 Dec PM |
| `stage-7-submission` | 6-hour run log, README, video, hardening | 23 Dec AM |

Unattended runs: **21 Dec night** (trial with stages 1–4) and **22 Dec night** (final, full pipeline).

## Cut from the original scope
Installable GitHub App, PR-triggered testing, Repositories and Experiments pages, Kafka/RabbitMQ, other languages, multi-tenant SaaS.

## The six experiments
| Experiment | Planted bug in ReplayMart | Invariant checked |
|---|---|---|
| Duplicate delivery | Payment webhook processed twice | One order state change per webhook event id |
| Request retry | `POST /orders` has no idempotency key handling | One order per idempotency key |
| Worker crash | Stock deducted before the order is committed | Stock deducted ⇔ order confirmed |
| Concurrent execution | Last-item stock check is read-then-write | Stock never below 0, never oversold |
| Delayed acknowledgement | Notification job not idempotent; redelivered after a slow ack | One notification per order event |
| Transaction interruption | Order + inventory written without a transaction | Orders and inventory always consistent |
