# Stage 2 – Experiment engine

`packages/experiments` starts ReplayMart as real child processes, runs six reliability experiments against it, checks invariants in the database, and records a reproducible **Failure Replay** for every failure. Against the current ReplayMart (which has the planted Stage 1 bugs), **every experiment must fail** with the invariants below. After a correct repair, the same experiment must pass.

Dependencies already installed: `pg`, `bullmq`, `@replayguard/contracts`. Use global `fetch` for HTTP. Do not add others.

Done means: `npm run typecheck` and `npm test` pass with Postgres and Redis running, and `packages/experiments/tests/acceptance/` is unchanged.

## Files and exact exports (all re-exported from `src/index.ts`)

### `src/target.ts`
```ts
export interface TargetOptions {
  rootDir: string;        // ReplayMart folder, e.g. <repo>/apps/replaymart
  databaseUrl?: string;   // default process.env.DATABASE_URL ?? 'postgres://replaymart:replaymart@localhost:5432/replaymart'
  redisUrl?: string;      // default process.env.REDIS_URL ?? 'redis://localhost:6379'
  apiPort?: number;       // default: a free port (listen on port 0 to find one)
}
export interface ProcessHandle {
  pid: number;
  exited: Promise<number | null>; // resolves with the exit code (137 when a fault point exits)
  stop(): Promise<void>;          // SIGTERM, then SIGKILL after 3 s; resolves when the process is gone
}
export interface Target {
  baseUrl: string;        // http://127.0.0.1:<port>
  pool: Pool;             // pg Pool on the target database
  queuePrefix: string;
  reset(): Promise<void>;
  startWorker(faults?: string): Promise<ProcessHandle>;
  waitForIdle(timeoutMs?: number): Promise<void>;
  close(): Promise<void>;
}
export function startTarget(options: TargetOptions): Promise<Target>;
```
- Child processes run `process.execPath` with args `['--import', 'tsx', 'src/server.ts']` (or `src/worker.ts`), `cwd: rootDir`, and env: `DATABASE_URL`, `REDIS_URL`, `PORT`, `REPLAYMART_QUEUE_PREFIX=<queuePrefix>`, `REPLAYMART_LOCK_MS=1000`, `REPLAYMART_STALLED_MS=1000`, `REPLAYMART_FAULTS=<faults or ''>`.
- `queuePrefix` is `rg-` plus a random UUID, new per `startTarget` call.
- `startTarget` starts the API process and resolves once `GET /health` returns 200 (poll, 20 s timeout). On timeout, throw an error that includes the last lines of the process output.
- `startWorker` resolves once the worker prints `replaymart worker ready` (15 s timeout).
- `reset()`: stop all running workers, remove every job from both queues (`obliterate({ force: true })` on `fulfilment` and `notifications` with the prefix), `TRUNCATE products, orders, payments, notifications RESTART IDENTITY CASCADE`, then insert `('sku-mug','ReplayMart Mug',1299,10)` and `('sku-last-hoodie','Last Limited Hoodie',4999,1)`.
- `waitForIdle(timeoutMs = 20000)`: poll every 200 ms; idle means both queues have zero `waiting`, `active`, `delayed` and `prioritized` jobs on 3 polls in a row. Throw on timeout.
- `close()`: stop every process started by this target, close the BullMQ queue objects and the pool.

### `src/types.ts`, `src/experiments/*.ts` – one file per kind
```ts
export interface ExperimentContext {
  target: Target;
  record(type: ReplayEvent['type'], payload: Record<string, unknown>): void; // adds an event with atMs
}
export interface ExperimentOutcome {
  config: Record<string, unknown>;
  initialState: Record<string, unknown>;
  expected: Record<string, unknown>;
  actual: Record<string, unknown>;
  violations: InvariantViolation[];
}
export interface ExperimentDefinition {
  kind: ExperimentKind;
  title: string;
  description: string;
  run(ctx: ExperimentContext): Promise<ExperimentOutcome>;
}
export const EXPERIMENTS: readonly ExperimentDefinition[]; // exactly one per kind, in EXPERIMENT_KINDS order
export function getExperiment(kind: ExperimentKind): ExperimentDefinition;
```

### `src/run.ts`
```ts
export interface RunOptions { commitSha: string; now?: () => Date }
export function runExperiment(def: ExperimentDefinition, target: Target, options: RunOptions): Promise<ExperimentResult>;
```
1. `await target.reset()`, then note `startedAt`.
2. Call `def.run(ctx)`. `ctx.record` pushes `{ atMs: ms since startedAt, type, payload }`.
3. No violations → `status: 'passed'`, no `replay`. Violations → `status: 'failed'` with `replay: FailureReplay` built from the outcome, the recorded events, `kind`, `commitSha`, and `recordedAt` = `finishedAt`.
4. If `run` throws → `status: 'error'`, `error` = the message, `violations: []`, no `replay`. Never rethrow.
5. `experimentId` and `replay.id` are `<kind>-<8 random hex chars>`. Dates are ISO strings from `options.now` (default `new Date()`).

### `src/score.ts` (feature D: reliability score)
```ts
export interface ReliabilityScore {
  overall: number | null;                          // mean of byKind values, rounded; null if nothing tested
  byKind: Partial<Record<ExperimentKind, number>>; // round(100 × passed / (passed + failed))
  untested: ExperimentKind[];                      // kinds with no passed or failed result, in EXPERIMENT_KINDS order
}
export function reliabilityScore(results: ExperimentResult[]): ReliabilityScore;
```
`error` and `skipped` results count as untested.

### `src/replay-store.ts` (feature A: Failure Replay)
```ts
export function saveReplay(dir: string, replay: FailureReplay): Promise<string>; // creates dir; writes <dir>/<id>.json (2-space JSON); returns the path
export function loadReplay(path: string): Promise<FailureReplay>;                // throws if kind is unknown, id is not a string, or events is not an array
```

### `src/cli.ts` – `npm run experiments -- [--kind <kind>|all] [--out <dir>]`
Defaults: `--kind all`, `--out .replayguard`. Starts a target on `apps/replaymart`, reads `git rev-parse HEAD` for `commitSha`, runs the selected experiments, prints one line per result (`kind  status  invariants`), prints the reliability score, writes `<out>/results/<ISO timestamp>.json` (array of results) and each replay via `saveReplay(<out>/replays, …)`, then closes the target. Exit code 0 when every experiment ran (passed or failed), 1 if any errored.

## The six experiments
Use the HTTP API for orders and webhooks, and `target.pool` for reading results. Record an event for every HTTP call (`http`/`webhook`), worker start (`job`, with faults), and worker exit (`crash`, with exit code).

| Kind | Scenario | Invariants (exact names) |
|---|---|---|
| `duplicate-delivery` | 1 worker, no faults. Create order `sku-mug` ×1. Send the **same** `succeeded` payment webhook (same `eventId`) twice. `waitForIdle`. | `one-payment-per-event` (payments with that event id = 1) · `stock-deducted-once` (stock = 9) · `one-notification-per-order` (= 1) |
| `request-retry` | No worker. `POST /orders` twice with the same `Idempotency-Key` and body. | `one-order-per-idempotency-key` (orders with that key = 1) |
| `worker-crash` | Worker A with `fulfil:after-stock-deducted=exit`. Create + pay `sku-mug` ×1. Await A's exit (15 s). Start worker B, no faults. Wait until the order is `fulfilled` (20 s, then stop waiting), then `waitForIdle`. | `stock-deducted-once` (stock = 9) · `order-fulfilled-after-recovery` (status = `fulfilled`) |
| `concurrent-execution` | Workers A and B, each with `fulfil:after-stock-read=delay:500`. Create two orders `sku-last-hoodie` ×1 (stock is 1). Pay both at the same time (`Promise.all`). `waitForIdle`. | `no-oversell` (sum of quantity of `fulfilled` orders for that product ≤ 1) |
| `delayed-ack` | Worker A with `notify:after-insert=exit`. Create + pay `sku-mug` ×1. Await A's exit. Start worker B, no faults. `waitForIdle`. | `one-notification-per-order` (= 1) |
| `transaction-interruption` | 1 worker with `fulfil:after-stock-deducted=throw`. Create + pay `sku-mug` ×1. `waitForIdle` (the job fails after its 3 attempts). | `stock-matches-order-state` (stock = 9 if the order is `fulfilled`, otherwise 10) |

Each violation: `{ invariant, expected, actual }` with the numbers or status from the table.
