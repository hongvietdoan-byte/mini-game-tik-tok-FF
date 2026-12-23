import { describe, expect, it, vi } from 'vitest';
import { runSingleFlight } from './cinemaSingleFlight';

describe('runSingleFlight', () => {
  it('shares an active read, releases after failure and allows the next read to recover', async () => {
    let fail!: (error: Error) => void;
    const operation = vi.fn(() => new Promise<string>((_resolve, reject) => { fail = reject; }));
    const slot: { current: Promise<string> | null } = { current: null };

    const first = runSingleFlight(slot, operation);
    const second = runSingleFlight(slot, operation);
    expect(first).toBe(second);
    await Promise.resolve();
    expect(operation).toHaveBeenCalledTimes(1);
    fail(new Error('timeout'));
    await expect(Promise.all([first, second])).rejects.toThrow('timeout');

    const recovered = runSingleFlight(slot, () => Promise.resolve('recovered'));
    await expect(recovered).resolves.toBe('recovered');
    expect(operation).toHaveBeenCalledTimes(1);
  });
});
