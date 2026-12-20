// Acceptance tests – protected file, do not edit (see AGENTS.md).
import type { ExperimentKind, ExperimentResult, ExperimentStatus } from '@replayguard/contracts';
import { describe, expect, it } from 'vitest';
import { reliabilityScore } from '../../src/score';

function result(kind: ExperimentKind, status: ExperimentStatus): ExperimentResult {
  return {
    experimentId: `${kind}-0000`,
    kind,
    status,
    startedAt: '2026-12-20T00:00:00.000Z',
    finishedAt: '2026-12-20T00:00:01.000Z',
    violations: [],
  };
}

describe('reliabilityScore', () => {
  it('reports nothing tested for no results', () => {
    const score = reliabilityScore([]);
    expect(score.overall).toBeNull();
    expect(score.byKind).toEqual({});
    expect(score.untested).toHaveLength(6);
  });

  it('scores each kind by pass rate and averages them', () => {
    const score = reliabilityScore([
      result('request-retry', 'passed'),
      result('request-retry', 'failed'),
      result('worker-crash', 'passed'),
      result('delayed-ack', 'failed'),
    ]);
    expect(score.byKind).toEqual({ 'request-retry': 50, 'worker-crash': 100, 'delayed-ack': 0 });
    expect(score.overall).toBe(50);
  });

  it('rounds and treats errors and skips as untested', () => {
    const score = reliabilityScore([
      result('duplicate-delivery', 'passed'),
      result('duplicate-delivery', 'passed'),
      result('duplicate-delivery', 'failed'),
      result('worker-crash', 'error'),
      result('delayed-ack', 'skipped'),
    ]);
    expect(score.byKind).toEqual({ 'duplicate-delivery': 67 });
    expect(score.overall).toBe(67);
    expect(score.untested).toEqual([
      'request-retry',
      'worker-crash',
      'concurrent-execution',
      'delayed-ack',
      'transaction-interruption',
    ]);
  });
});
