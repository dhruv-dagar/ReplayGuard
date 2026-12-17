# Rules for coding agents (Tirion)

Read this file and the current stage spec in `docs/stages/` before writing code.

## Stack
TypeScript (strict), Node.js 22.18+, npm workspaces, Vitest, Express, PostgreSQL (`pg`), Redis + BullMQ, Omega (`@future-agi/omega-*`). No build step: packages export `src/index.ts` and run with `tsx`.

## Layout
- `packages/contracts` – shared types. Import them from `@replayguard/contracts`. Do not edit unless the stage spec says so.
- `packages/*` – ReplayGuard libraries (experiments, agents, repair, github).
- `apps/replaymart` – the sample shop backend that ReplayGuard tests.
- `apps/dashboard` – React + Vite UI.

## Hard rules
1. Never edit, delete or skip anything under `**/tests/acceptance/**`. Those tests are the spec. Make them pass by changing source code.
2. Before you finish, `npm run typecheck` and `npm test` must both pass.
3. Every new source file gets unit tests next to it (`*.test.ts`). Keep coverage on new code at 80% or more, because the SonarQube quality gate checks it.
4. Write code that passes SonarQube: no `any`, no unused code, no empty catch blocks, small functions, no hard-coded secrets (read config from `process.env`), no `console.log` in library code.
5. Only add the dependencies the stage spec lists. If you need another, say why in the commit message.
6. Keep changes inside the current stage's scope.

## Commits
Prefix commit messages with `[tirion]`, for example `[tirion] stage 1: order service with transactions`.
