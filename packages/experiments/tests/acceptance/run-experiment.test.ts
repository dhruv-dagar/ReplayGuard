// Acceptance tests – protected file, do not edit (see AGENTS.md).
import { describe, expect, it, vi } from 'vitest';
import { runExperiment } from '../../src/run';
import type { Target } from '../../src/target';
import type { ExperimentDefinition, ExperimentOutcome } from '../../src/types';

function fakeTarget() {
  const reset = vi.fn(async () => undefined);
  return { target: { reset } as unknown as Target, reset };
}

const clean: ExperimentOutcome = {
  config: { workers: 1 },
  initialState: { stock: 10 },
  expected: { stock: 9 },
  actual: { stock: 9 },
  violations: [],
};

function definition(run: ExperimentDefinition['run']): ExperimentDefinition {
  return { kind: 'worker-crash', title: 'Worker crash', description: 'test', run };
}

const now = () => new Date('2026-12-20T00:00:00.000Z');

describe('runExperiment', () => {
  it('resets the target first and passes when there are no violations', async () => {
    const { target, reset } = fakeTarget();
    const result = await runExperiment(definition(async () => clean), target, { commitSha: 'abc', now });
    expect(reset).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ kind: 'worker-crash', status: 'passed', violations: [] });
    expect(result.replay).toBeUndefined();
    expect(result.experimentId).toMatch(/^worker-crash-[0-9a-f]{8}$/);
    expect(result.startedAt).toBe('2026-12-20T00:00:00.000Z');
  });

  it('fails with a full replay when invariants are violated', async () => {
    const { target } = fakeTarget();
    const violation = { invariant: 'stock-deducted-once', expected: 9, actual: 8 };
    const result = await runExperiment(
      definition(async (ctx) => {
        ctx.record('job', { faults: 'fulfil:after-stock-deducted=exit' });
        ctx.record('crash', { exitCode: 137 });
        return { ...clean, actual: { stock: 8 }, violations: [violation] };
      }),
      target,
      { commitSha: 'abc123', now },
    );
    expect(result.status).toBe('failed');
    expect(result.violations).toEqual([violation]);
    expect(result.replay).toMatchObject({
      kind: 'worker-crash',
      commitSha: 'abc123',
      config: { workers: 1 },
      initialState: { stock: 10 },
      expected: { stock: 9 },
      actual: { stock: 8 },
      recordedAt: result.finishedAt,
    });
    expect(result.replay?.id).toMatch(/^worker-crash-[0-9a-f]{8}$/);
    expect(result.replay?.events.map((e) => e.type)).toEqual(['job', 'crash']);
    expect(result.replay?.events.every((e) => e.atMs >= 0)).toBe(true);
  });

  it('reports an error instead of throwing when the experiment crashes', async () => {
    const { target } = fakeTarget();
    const result = await runExperiment(
      definition(async () => {
        throw new Error('worker never became ready');
      }),
      target,
      { commitSha: 'abc', now },
    );
    expect(result).toMatchObject({ status: 'error', error: 'worker never became ready', violations: [] });
    expect(result.replay).toBeUndefined();
  });
});
