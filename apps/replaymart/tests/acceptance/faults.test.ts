// Acceptance tests – protected file, do not edit (see AGENTS.md).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFaultInjector, FaultInjectedError, parseFaults } from '../../src/faults';

describe('parseFaults', () => {
  it('returns an empty map for an empty spec', () => {
    expect(parseFaults('').size).toBe(0);
  });

  it('parses exit, throw and delay modes', () => {
    const faults = parseFaults(
      'fulfil:after-stock-deducted=exit, notify:after-insert=delay:50,webhook:after-payment-insert=throw',
    );
    expect(faults.get('fulfil:after-stock-deducted')).toEqual({ type: 'exit' });
    expect(faults.get('notify:after-insert')).toEqual({ type: 'delay', ms: 50 });
    expect(faults.get('webhook:after-payment-insert')).toEqual({ type: 'throw' });
  });

  it.each(['nope=exit', 'notify:after-insert=explode', 'notify:after-insert=delay:abc', 'notify:after-insert'])(
    'rejects %s',
    (spec) => {
      expect(() => parseFaults(spec)).toThrow();
    },
  );
});

describe('createFaultInjector', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('does nothing at points without a fault', async () => {
    const exit = vi.fn();
    await expect(createFaultInjector('', { exit }).point('notify:after-insert')).resolves.toBeUndefined();
    expect(exit).not.toHaveBeenCalled();
  });

  it('rejects with FaultInjectedError in throw mode', async () => {
    const injector = createFaultInjector('notify:after-insert=throw');
    await expect(injector.point('notify:after-insert')).rejects.toBeInstanceOf(FaultInjectedError);
  });

  it('exits with code 137 in exit mode', async () => {
    const exit = vi.fn();
    await createFaultInjector('fulfil:after-stock-deducted=exit', { exit }).point('fulfil:after-stock-deducted');
    expect(exit).toHaveBeenCalledWith(137);
  });

  it('waits in delay mode', async () => {
    vi.useFakeTimers();
    let done = false;
    const pending = createFaultInjector('notify:after-insert=delay:1000')
      .point('notify:after-insert')
      .then(() => {
        done = true;
      });
    await vi.advanceTimersByTimeAsync(999);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(done).toBe(true);
  });
});
