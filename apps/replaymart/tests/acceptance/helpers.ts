// Acceptance test harness – protected file, do not edit (see AGENTS.md).
import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import type { Pool } from 'pg';
import { createApp } from '../../src/app';
import { loadConfig } from '../../src/config';
import { createPool, migrate, resetDatabase, seedProducts } from '../../src/db';
import { createFaultInjector } from '../../src/faults';
import { createQueues, type Queues } from '../../src/queue';
import { startWorkers, type Workers } from '../../src/workers';

export interface Harness {
  app: Express;
  pool: Pool;
  queues: Queues;
  reset(): Promise<void>;
  close(): Promise<void>;
}

export async function startHarness(options: { withWorkers?: boolean } = {}): Promise<Harness> {
  const config = loadConfig();
  const prefix = `test-${randomUUID()}`;
  const pool = createPool(config.databaseUrl);
  await migrate(pool);
  const faults = createFaultInjector('');
  const queues = createQueues(config.redisUrl, prefix);
  const workers: Workers | undefined = options.withWorkers
    ? startWorkers({ pool, queues, redisUrl: config.redisUrl, prefix, faults })
    : undefined;
  const app = createApp({ pool, queues, faults });

  const reset = async (): Promise<void> => {
    await queues.fulfilment.drain(true);
    await queues.notifications.drain(true);
    await resetDatabase(pool);
    await seedProducts(pool);
  };
  await reset();

  return {
    app,
    pool,
    queues,
    reset,
    async close() {
      await workers?.close();
      await queues.close();
      await pool.end();
    },
  };
}

export async function waitFor<T>(check: () => Promise<T | undefined>, timeoutMs = 10_000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = await check();
    if (value !== undefined) return value;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`waitFor timed out after ${timeoutMs} ms`);
}

export async function orderStatus(pool: Pool, orderId: string): Promise<string | undefined> {
  const { rows } = await pool.query<{ status: string }>('SELECT status FROM orders WHERE id = $1', [orderId]);
  return rows[0]?.status;
}

export async function productStock(pool: Pool, productId: string): Promise<number | undefined> {
  const { rows } = await pool.query<{ stock: number }>('SELECT stock FROM products WHERE id = $1', [productId]);
  return rows[0]?.stock;
}

export async function countRows(pool: Pool, table: 'payments' | 'notifications', orderId: string): Promise<number> {
  const { rows } = await pool.query<{ n: number }>(`SELECT count(*)::int AS n FROM ${table} WHERE order_id = $1`, [orderId]);
  return rows[0]?.n ?? 0;
}
