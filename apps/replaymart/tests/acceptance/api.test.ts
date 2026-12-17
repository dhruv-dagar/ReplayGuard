// Acceptance tests – protected file, do not edit (see AGENTS.md).
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_PRODUCTS } from '../../src/db';
import { countRows, type Harness, orderStatus, productStock, startHarness } from './helpers';

let h: Harness;

beforeAll(async () => {
  h = await startHarness();
});

afterAll(async () => {
  await h.close();
});

beforeEach(async () => {
  await h.reset();
});

async function createOrder(productId: string, quantity: number): Promise<string> {
  const res = await request(h.app).post('/orders').send({ productId, quantity });
  expect(res.status).toBe(201);
  return res.body.id as string;
}

describe('health and products', () => {
  it('GET /health', async () => {
    const res = await request(h.app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('GET /products lists the seeded products', async () => {
    const res = await request(h.app).get('/products');
    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(DEFAULT_PRODUCTS.length);
    expect(res.body).toContainEqual({ id: 'sku-mug', name: 'ReplayMart Mug', priceCents: 1299, stock: 10 });
    expect(res.body).toContainEqual({ id: 'sku-last-hoodie', name: 'Last Limited Hoodie', priceCents: 4999, stock: 1 });
  });

  it('GET /products/:id returns one product or 404', async () => {
    expect((await request(h.app).get('/products/sku-mug')).body.stock).toBe(10);
    const missing = await request(h.app).get('/products/nope');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'not_found' });
  });
});

describe('POST /orders', () => {
  it('creates a pending order without changing stock', async () => {
    const res = await request(h.app).post('/orders').send({ productId: 'sku-mug', quantity: 2 });
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ productId: 'sku-mug', quantity: 2, amountCents: 2598, status: 'pending' });
    expect(typeof res.body.id).toBe('string');
    expect(typeof res.body.createdAt).toBe('string');
    expect(await productStock(h.pool, 'sku-mug')).toBe(10);
  });

  it('stores the Idempotency-Key header', async () => {
    const res = await request(h.app)
      .post('/orders')
      .set('Idempotency-Key', 'key-123')
      .send({ productId: 'sku-mug', quantity: 1 });
    expect(res.status).toBe(201);
    const { rows } = await h.pool.query('SELECT idempotency_key FROM orders WHERE id = $1', [res.body.id]);
    expect(rows[0]?.idempotency_key).toBe('key-123');
  });

  it('returns 409 when quantity exceeds stock', async () => {
    const res = await request(h.app).post('/orders').send({ productId: 'sku-last-hoodie', quantity: 2 });
    expect(res.status).toBe(409);
    expect(res.body).toEqual({ error: 'insufficient_stock' });
  });

  it('returns 404 for an unknown product', async () => {
    const res = await request(h.app).post('/orders').send({ productId: 'nope', quantity: 1 });
    expect(res.status).toBe(404);
  });

  it.each([
    {},
    { productId: 'sku-mug' },
    { productId: 'sku-mug', quantity: 0 },
    { productId: 'sku-mug', quantity: 1.5 },
    { productId: 'sku-mug', quantity: '2' },
    { productId: 7, quantity: 1 },
  ])('returns 400 for invalid body %j', async (body) => {
    const res = await request(h.app).post('/orders').send(body);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'invalid_request' });
  });
});

describe('GET /orders/:id', () => {
  it('returns the order', async () => {
    const id = await createOrder('sku-mug', 3);
    const res = await request(h.app).get(`/orders/${id}`);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id, productId: 'sku-mug', quantity: 3, amountCents: 3897, status: 'pending' });
  });

  it.each([randomUUID(), 'not-a-uuid'])('returns 404 for %s', async (id) => {
    const res = await request(h.app).get(`/orders/${id}`);
    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'not_found' });
  });
});

describe('POST /webhooks/payments', () => {
  it('marks the order paid, records the payment and enqueues fulfilment', async () => {
    const orderId = await createOrder('sku-mug', 2);
    const res = await request(h.app)
      .post('/webhooks/payments')
      .send({ eventId: 'evt-1', orderId, status: 'succeeded', amountCents: 2598 });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ received: true });
    expect(await orderStatus(h.pool, orderId)).toBe('paid');
    expect(await countRows(h.pool, 'payments', orderId)).toBe(1);

    const jobs = await h.queues.fulfilment.getJobs(['waiting']);
    expect(jobs).toHaveLength(1);
    expect(jobs[0]?.name).toBe('fulfil-order');
    expect(jobs[0]?.data).toEqual({ orderId });
  });

  it('cancels the order when the payment failed', async () => {
    const orderId = await createOrder('sku-mug', 1);
    const res = await request(h.app)
      .post('/webhooks/payments')
      .send({ eventId: 'evt-2', orderId, status: 'failed', amountCents: 1299 });
    expect(res.status).toBe(200);
    expect(await orderStatus(h.pool, orderId)).toBe('cancelled');
    expect(await h.queues.fulfilment.getJobs(['waiting'])).toHaveLength(0);
  });

  it('returns 404 for an unknown order', async () => {
    const res = await request(h.app)
      .post('/webhooks/payments')
      .send({ eventId: 'evt-3', orderId: randomUUID(), status: 'succeeded', amountCents: 100 });
    expect(res.status).toBe(404);
  });

  it.each([
    {},
    { eventId: 'evt-4', orderId: 'x', status: 'refunded', amountCents: 100 },
    { eventId: 'evt-4', status: 'succeeded', amountCents: 100 },
    { eventId: 5, orderId: 'x', status: 'succeeded', amountCents: 100 },
    { eventId: 'evt-4', orderId: 'x', status: 'succeeded', amountCents: '100' },
  ])('returns 400 for invalid body %j', async (body) => {
    const res = await request(h.app).post('/webhooks/payments').send(body);
    expect(res.status).toBe(400);
  });
});
