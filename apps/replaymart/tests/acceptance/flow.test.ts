// Acceptance tests – protected file, do not edit (see AGENTS.md).
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { countRows, type Harness, orderStatus, productStock, startHarness, waitFor } from './helpers';

let h: Harness;

beforeAll(async () => {
  h = await startHarness({ withWorkers: true });
});

afterAll(async () => {
  await h.close();
});

beforeEach(async () => {
  await h.reset();
});

async function orderAndPay(productId: string, quantity: number, eventId: string): Promise<string> {
  const order = await request(h.app).post('/orders').send({ productId, quantity });
  expect(order.status).toBe(201);
  const orderId = order.body.id as string;
  const paid = await request(h.app)
    .post('/webhooks/payments')
    .send({ eventId, orderId, status: 'succeeded', amountCents: order.body.amountCents });
  expect(paid.status).toBe(200);
  return orderId;
}

const statusIs = (orderId: string, expected: string) => async () =>
  (await orderStatus(h.pool, orderId)) === expected ? true : undefined;

describe('order to fulfilment', () => {
  it('fulfils a paid order, deducts stock once and sends one notification', async () => {
    const orderId = await orderAndPay('sku-mug', 2, 'evt-flow-1');

    await waitFor(statusIs(orderId, 'fulfilled'));
    expect(await productStock(h.pool, 'sku-mug')).toBe(8);
    await waitFor(async () => ((await countRows(h.pool, 'notifications', orderId)) === 1 ? true : undefined));

    const { rows } = await h.pool.query('SELECT type FROM notifications WHERE order_id = $1', [orderId]);
    expect(rows).toEqual([{ type: 'order-fulfilled' }]);
  });

  it('marks the order out_of_stock when stock ran out before fulfilment', async () => {
    const order = await request(h.app).post('/orders').send({ productId: 'sku-last-hoodie', quantity: 1 });
    expect(order.status).toBe(201);
    const orderId = order.body.id as string;
    await h.pool.query("UPDATE products SET stock = 0 WHERE id = 'sku-last-hoodie'");

    await request(h.app)
      .post('/webhooks/payments')
      .send({ eventId: 'evt-flow-2', orderId, status: 'succeeded', amountCents: 4999 });

    await waitFor(statusIs(orderId, 'out_of_stock'));
    expect(await productStock(h.pool, 'sku-last-hoodie')).toBe(0);
    expect(await countRows(h.pool, 'notifications', orderId)).toBe(0);
  });
});
