# ReplayGuard

**Autonomous overnight reliability engineering for Node.js backends.**

While you sleep, a team of Omega agents runs failure experiments against your backend (duplicate webhooks, retried requests, worker crashes, races, slow acknowledgements, interrupted transactions). Tirion repairs what breaks, SonarQube and independent re-runs verify each fix, and you wake up to verified draft PRs and a Morning Report.

> Built for the WeMakeDevs **Night Shift** hackathon. Status: in progress – see [docs/PLAN.md](docs/PLAN.md).

## How it works
```
Omega orchestrator
  → Repository Analysis agent → Experiment Planning agent
  → Experiment Engine (isolated Docker: app + Postgres + Redis/BullMQ)
  → Failure Analysis agent
  → Tirion Repair worker (headless, in a git worktree)
  → Verification agent: rerun the same experiment + tests + SonarQube gate + protected-test check
  → Draft PR (never duplicated) → Morning Report
```
Every step is checkpointed by Omega, so a crashed run resumes from the last completed step.

## Quick start
Requires Node.js 22.18+ and Docker.
```bash
npm install
npm run infra:up
npm test
```
Full setup: [docs/SETUP.md](docs/SETUP.md).

## AI tools used
- **Tirion** (Sonar) – main coding agent. It writes the implementation of every stage (commits tagged `[tirion]`) and is ReplayGuard's runtime repair worker.
- **SonarQube Cloud** – quality gate on `main` and on every repair.
- **Omega** (Future AGI) – agent runtime.
- **Claude** (Anthropic) – planning, stage specs, acceptance tests, scaffolding and code review (commits tagged `[claude]`).

How the work is split: [docs/WORKFLOW.md](docs/WORKFLOW.md).

## License
MIT
