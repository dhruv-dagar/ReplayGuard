# Stage 1 – ReplayMart (sample backend)

ReplayMart is the small shop backend that ReplayGuard tests overnight. It must work correctly on the happy path **and** contain the intentional reliability bugs listed below, because the Stage 2 experiments must find them and the Stage 4 repair loop must fix them.

Location: `apps/replaymart`. Dependencies are already installed: `express` (v5), `pg`, `bullmq`; dev: `supertest`, `@types/*`. Do not add others.

Done means: `npm run typecheck` and `npm test` pass with Postgres and Redis running (`npm run infra:up`), and the acceptance tests in `apps/replaymart/tests/acceptance/` are unchanged.

## Files and exact exports

### `src/config.ts`
```ts
export interface ReplayMartConfig {
  databaseUrl: string;      // DATABASE_URL, default postgres://replaymart:replaymart@localhost:5432/replaymart
  redisUrl: string;         // REDIS_URL, default redis://localhost:6379
  port: number;             // PORT, default 3000
  faults: string;           // REPLAYMART_FAULTS, default ''
  queuePrefix: string;      // REPLAYMART_QUEUE_PREFIX, default 'replaymart'
  lockDurationMs: number;   // REPLAYMART_LOCK_MS, default 30000
  stalledIntervalMs: number;// REPLAYMART_STALLED_MS, default 30000
}
export function loadConfig(env?: NodeJS.ProcessEnv): ReplayMartConfig; // env defaults to process.env; invalid numbers throw
```

### `src/faults.ts` – fault injection used by experiments
```ts
export const FAULT_POINTS = [
  'webhook:after-payment-insert',
  'fulfil:after-stock-read',
  'fulfil:after-stock-deducted',
  'notify:after-insert',
] as const;
export type FaultPointName = (typeof FAULT_POINTS)[number];
export type FaultMode = { type: 'exit' } | { type: 'throw' } | { type: 'delay'; ms: number };
export class FaultInjectedError extends Error { constructor(point: FaultPointName) }
export function parseFaults(spec: string): Map<FaultPointName, FaultMode>;
export interface FaultInjector { point(name: FaultPointName): Promise<void> }
export function createFaultInjector(spec: string, options?: { exit?: (code: number) => void }): FaultInjector;
```
- Spec format: comma-separated `point=mode`, whitespace ignored. Modes: `exit`, `throw`, `delay:<ms>`. Unknown point, unknown mode or bad number → throw `Error`. Empty string → empty map.
- `point(name)`: no fault → resolve. `throw` → reject with `FaultInjectedError`. `delay:<ms>` → wait then resolve. `exit` → call `options.exit` (default `process.exit`) with **137**.

### `src/db.ts`
```ts
export interface SeedProduct { id: string; name: string; priceCents: number; stock: number }
export const DEFAULT_PRODUCTS: SeedProduct[];
export function createPool(databaseUrl: string): Pool;           // pg Pool
export function migrate(pool: Pool): Promise<void>;              // idempotent (CREATE TABLE IF NOT EXISTS)
export function resetDatabase(pool: Pool): Promise<void>;        // TRUNCATE all tables RESTART IDENTITY CASCADE
export function seedProducts(pool: Pool, products?: SeedProduct[]): Promise<void>; // upsert by id; default DEFAULT_PRODUCTS
```
`DEFAULT_PRODUCTS` must contain at least these two:
- `{ id: 'sku-mug', name: 'ReplayMart Mug', priceCents: 1299, stock: 10 }`
- `{ id: 'sku-last-hoodie', name: 'Last Limited Hoodie', priceCents: 4999, stock: 1 }`

Schema (exact table and column names – experiments query them):
```sql
products      (id TEXT PRIMARY KEY, name TEXT NOT NULL, price_cents INT NOT NULL, stock INT NOT NULL)
orders        (id UUID PRIMARY KEY DEFAULT gen_random_uuid(), product_id TEXT NOT NULL REFERENCES products(id),
               quantity INT NOT NULL, amount_cents INT NOT NULL, status TEXT NOT NULL,
               idempotency_key TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT now())
payments      (id BIGSERIAL PRIMARY KEY, order_id UUID NOT NULL REFERENCES orders(id), event_id TEXT NOT NULL,
               amount_cents INT NOT NULL, status TEXT NOT NULL, created_at TIMESTAMPTZ NOT NULL DEFAULT now())
notifications (id BIGSERIAL PRIMARY KEY, order_id UUID NOT NULL REFERENCES orders(id), type TEXT NOT NULL,
               created_at TIMESTAMPTZ NOT NULL DEFAULT now())
```
Order `status` values: `pending`, `paid`, `fulfilled`, `out_of_stock`, `cancelled`.

### `src/queue.ts`
```ts
export interface Queues { fulfilment: Queue; notifications: Queue; close(): Promise<void> } // bullmq Queue
export function createQueues(redisUrl: string, prefix: string): Queues;
```
- Queue names `fulfilment` and `notifications`, both using `prefix`.
- Fulfilment jobs: name `fulfil-order`, data `{ orderId }`, `attempts: 3`, `backoff: { type: 'fixed', delay: 100 }`.
- Notification jobs: name `order-fulfilled`, data `{ orderId }`.

### `src/workers.ts`
```ts
export interface WorkerDeps {
  pool: Pool; queues: Queues; redisUrl: string; prefix: string; faults: FaultInjector;
  lockDurationMs?: number; stalledIntervalMs?: number;
}
export interface Workers { ready(): Promise<void>; close(): Promise<void> } // ready = every BullMQ worker's waitUntilReady()
export function startWorkers(deps: WorkerDeps): Workers;
```
Starts one BullMQ `Worker` per queue, passing `lockDuration` and `stalledInterval` when given.

### `src/app.ts`
```ts
export interface AppDeps { pool: Pool; queues: Queues; faults: FaultInjector }
export function createApp(deps: AppDeps): Express;
```

### `src/server.ts` and `src/worker.ts` (entry points)
`server.ts`: load config → pool → `migrate` → seed `DEFAULT_PRODUCTS` only if `products` is empty → queues → fault injector from `config.faults` → `createApp` → listen on `config.port`, then print exactly `replaymart api listening on <port>`. `worker.ts`: same setup, then `startWorkers` with `lockDurationMs`/`stalledIntervalMs` from config, `await workers.ready()`, then print exactly `replaymart worker ready`. The Stage 2 experiment engine starts these files as child processes and waits for those lines. Both close cleanly on `SIGTERM`/`SIGINT`. Logging with `console` is allowed only in these two files.

## HTTP API (JSON, camelCase)
Product: `{ id, name, priceCents, stock }`. Order: `{ id, productId, quantity, amountCents, status, createdAt }`.

| Method & path | Behaviour |
|---|---|
| `GET /health` | `200 { status: 'ok' }` |
| `GET /products` | `200` array of products sorted by id |
| `GET /products/:id` | `200` product, `404 { error: 'not_found' }` |
| `POST /orders` | Body `{ productId: string, quantity: positive integer }`, optional header `Idempotency-Key`. Invalid body → `400 { error: 'invalid_request' }`. Unknown product → `404 { error: 'not_found' }`. `quantity > stock` → `409 { error: 'insufficient_stock' }`. Otherwise insert order `pending` with `amount_cents = price × quantity`, store the header in `idempotency_key`, **do not change stock**, return `201` order. |
| `GET /orders/:id` | `200` order; unknown or non-UUID id → `404 { error: 'not_found' }` |
| `POST /webhooks/payments` | Body `{ eventId: string, orderId: string, status: 'succeeded' \| 'failed', amountCents: integer }`. Invalid → `400`. Unknown order → `404`. Otherwise see flow below, return `200 { received: true }`. |

Any unexpected error → `500 { error: 'internal_error' }` (never leak stack traces).

## Flows
**Payment webhook:** (1) insert a `payments` row; (2) `await faults.point('webhook:after-payment-insert')`; (3) if `succeeded`: set order `paid` and enqueue `fulfil-order`; if `failed`: set order `cancelled`.

**Fulfil worker (`fulfil-order`):** (1) load the order and the product's current `stock`; (2) if `stock < quantity` → set order `out_of_stock` and stop; otherwise `await faults.point('fulfil:after-stock-read')`; (3) `UPDATE products SET stock = $1` where `$1` is the value read in step 1 minus quantity; (4) `await faults.point('fulfil:after-stock-deducted')`; (5) set order `fulfilled`; (6) enqueue `order-fulfilled`.

**Notification worker (`order-fulfilled`):** (1) insert a `notifications` row with type `order-fulfilled`; (2) `await faults.point('notify:after-insert')`.

## Intentional reliability bugs – implement exactly like this
ReplayGuard exists to find and fix these. Build them as written. Do **not** fix them, do not add comments that point them out, and do not add unique constraints, transactions, row locks, `SELECT ... FOR UPDATE`, or status checks beyond what is written above.
1. `POST /orders` stores `Idempotency-Key` but never looks it up, so a retried request creates a second order.
2. The payment webhook never checks whether `eventId` was already processed (`payments.event_id` is not unique), so a redelivered event inserts another payment and enqueues another fulfilment.
3. The fulfil worker does not check the order's status, so a second fulfilment job for the same order deducts stock again and sends another notification.
4. The fulfil worker reads stock and writes back a computed value in separate statements (read-then-write), so two concurrent jobs can both sell the last item.
5. Steps in the webhook and fulfil flows run as separate statements without a transaction, so a crash or error between them leaves partial state, and a retried fulfil job deducts stock twice.
6. The notification worker is not idempotent, so a job redelivered after a crash creates a duplicate notification.
