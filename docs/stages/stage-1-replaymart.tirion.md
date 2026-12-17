You are implementing Stage 1 of ReplayGuard: the ReplayMart sample backend in `apps/replaymart`.

1. Read `AGENTS.md`, then `docs/stages/stage-1-replaymart.md` in full. The spec gives exact file names, exports, SQL schema, HTTP API and worker flows.
2. The acceptance tests in `apps/replaymart/tests/acceptance/` define "done". Read them. Never edit, skip or delete them.
3. Create these files in `apps/replaymart/src/`: `config.ts`, `faults.ts`, `db.ts`, `queue.ts`, `workers.ts`, `app.ts`, `server.ts`, `worker.ts`, with exactly the exports and signatures in the spec. Split validation and route handlers into extra files if that keeps functions small.
4. Implement the "Intentional reliability bugs" section exactly as written. This app is a test fixture for a reliability tool, so those behaviours must exist. Do not fix them, do not add transactions, row locks, unique constraints or extra status checks, and do not add comments that point them out.
5. Add unit tests next to source files (`*.test.ts`) for config parsing and request validation so coverage on new code stays at 80% or more.
6. Make sure Postgres and Redis are running (`npm run infra:up`), then run `npm run typecheck` and `npm test`. Fix the source code until both pass.
7. Finish with a short summary of the files you created and the test results.
