You are implementing Stage 2 of ReplayGuard: the experiment engine in `packages/experiments`.

1. Read `AGENTS.md`, `docs/stages/stage-2-experiments.md` in full, and `docs/stages/stage-1-replaymart.md` (the app you are testing: its schema, API, fault points and startup log lines).
2. The acceptance tests in `packages/experiments/tests/acceptance/` define "done". Read them. Never edit, skip or delete them, and do not change anything in `apps/replaymart` – its bugs are intentional and your experiments must detect them.
3. Create `src/index.ts`, `src/types.ts`, `src/target.ts`, `src/run.ts`, `src/score.ts`, `src/replay-store.ts`, `src/cli.ts`, and `src/experiments/` (one file per experiment plus `src/experiments/index.ts` exporting `EXPERIMENTS` and `getExperiment`), with exactly the exports in the spec. Import shared types from `@replayguard/contracts`.
4. Put small shared helpers (HTTP calls to ReplayMart, polling, SQL reads) in their own files so each experiment stays short.
5. Add unit tests next to source files for any pure logic not covered by the acceptance tests, keeping coverage on new code at 80% or more.
6. With Postgres and Redis running (`npm run infra:up`), run `npm run typecheck` and `npm test` until both pass. Then run `npm run experiments` and check that all six experiments report `failed`.
7. Finish with a short summary and the output of `npm run experiments`.
