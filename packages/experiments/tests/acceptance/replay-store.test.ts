// Acceptance tests – protected file, do not edit (see AGENTS.md).
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { FailureReplay } from '@replayguard/contracts';
import { describe, expect, it } from 'vitest';
import { loadReplay, saveReplay } from '../../src/replay-store';

const replay: FailureReplay = {
  id: 'worker-crash-1a2b3c4d',
  kind: 'worker-crash',
  commitSha: 'abc123',
  config: { faults: 'fulfil:after-stock-deducted=exit' },
  initialState: { stock: 10 },
  events: [{ atMs: 0, type: 'http', payload: { method: 'POST', path: '/orders', status: 201 } }],
  expected: { stock: 9 },
  actual: { stock: 8 },
  recordedAt: '2026-12-20T00:00:00.000Z',
};

describe('replay store', () => {
  it('saves to <dir>/<id>.json and loads it back unchanged', async () => {
    const dir = join(await mkdtemp(join(tmpdir(), 'rg-')), 'nested', 'replays');
    const path = await saveReplay(dir, replay);
    expect(path).toBe(join(dir, 'worker-crash-1a2b3c4d.json'));
    expect(await readFile(path, 'utf8')).toBe(JSON.stringify(replay, null, 2));
    expect(await loadReplay(path)).toEqual(replay);
  });

  it.each([
    { ...replay, kind: 'kafka-rebalance' },
    { ...replay, id: 7 },
    { ...replay, events: 'none' },
  ])('rejects an invalid replay file', async (bad) => {
    const path = join(await mkdtemp(join(tmpdir(), 'rg-')), 'bad.json');
    await writeFile(path, JSON.stringify(bad));
    await expect(loadReplay(path)).rejects.toThrow();
  });
});
