// Acceptance tests – protected file, do not edit (see AGENTS.md).
// Runs every experiment against the real ReplayMart (with its planted bugs) and expects each to fail.
import { fileURLToPath } from 'node:url';
import { EXPERIMENT_KINDS, type ExperimentKind } from '@replayguard/contracts';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { EXPERIMENTS, getExperiment } from '../../src/experiments';
import { runExperiment } from '../../src/run';
import { startTarget, type Target } from '../../src/target';

const REPLAYMART = fileURLToPath(new URL('../../../../apps/replaymart', import.meta.url));

const PRIMARY_INVARIANT: Record<ExperimentKind, string> = {
  'duplicate-delivery': 'one-payment-per-event',
  'request-retry': 'one-order-per-idempotency-key',
  'worker-crash': 'stock-deducted-once',
  'concurrent-execution': 'no-oversell',
  'delayed-ack': 'one-notification-per-order',
  'transaction-interruption': 'stock-matches-order-state',
};

let target: Target;

beforeAll(async () => {
  target = await startTarget({ rootDir: REPLAYMART });
}, 60_000);

afterAll(async () => {
  await target?.close();
}, 30_000);

describe('experiment catalogue', () => {
  it('has exactly one experiment per kind, in order', () => {
    expect(EXPERIMENTS.map((e) => e.kind)).toEqual([...EXPERIMENT_KINDS]);
    expect(getExperiment('delayed-ack').kind).toBe('delayed-ack');
  });
});

describe('planted ReplayMart bugs are detected', () => {
  it.each([...EXPERIMENT_KINDS])(
    '%s fails with its invariant and a replay',
    async (kind) => {
      const result = await runExperiment(getExperiment(kind), target, { commitSha: 'acceptance' });
      expect(result.error).toBeUndefined();
      expect(result.status).toBe('failed');
      expect(result.violations.map((v) => v.invariant)).toContain(PRIMARY_INVARIANT[kind]);
      expect(result.replay?.kind).toBe(kind);
      expect(result.replay?.events.length).toBeGreaterThan(0);
    },
    90_000,
  );
});
