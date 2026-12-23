import { describe, expect, it, vi } from 'vitest';
import { runSingleFlight, type SingleFlightSlot } from './cinemaSingleFlight';

describe('runSingleFlight', () => {
  it('shares an active read, releases after failure and allows the next read to recover', async () => {
    let fail!: (error: Error) => void;
    const operation = vi.fn(() => new Promise<string>((_resolve, reject) => { fail = reject; }));
    const slot: SingleFlightSlot<string> = { current: null, queued: null };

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

  it('queues one post-write read, shares periodic reads, and never overlaps operations', async () => {
    const slot: SingleFlightSlot<string> = { current: null, queued: null };
    let resolveRead!: (value: string) => void;
    let active = 0;
    let maximumActive = 0;
    let readCount = 0;
    const read = vi.fn(() => new Promise<string>((resolve) => {
      readCount += 1;
      active += 1;
      maximumActive = Math.max(maximumActive, active);
      resolveRead = (value) => { active -= 1; resolve(value); };
    }));

    const first = runSingleFlight(slot, read);
    const periodic = runSingleFlight(slot, read);
    const postWrite = runSingleFlight(slot, read, { queueIfBusy: true });
    const anotherPostWrite = runSingleFlight(slot, read, { queueIfBusy: true });
    expect(periodic).toBe(first);
    expect(anotherPostWrite).toBe(postWrite);
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(1);

    resolveRead('snapshot before write');
    await expect(first).resolves.toBe('snapshot before write');
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(2);
    const periodicDuringFollowUp = runSingleFlight(slot, read);
    resolveRead('snapshot after write');
    await expect(postWrite).resolves.toBe('snapshot after write');
    await expect(periodicDuringFollowUp).resolves.toBe('snapshot after write');
    expect(readCount).toBe(2);
    expect(maximumActive).toBe(1);
  });

  it('runs the queued read even when the active read fails', async () => {
    const slot: SingleFlightSlot<string> = { current: null, queued: null };
    let rejectFirst!: (error: Error) => void;
    let resolveSecond!: (value: string) => void;
    let readCount = 0;
    const read = vi.fn(() => {
      readCount += 1;
      if (readCount === 1) return new Promise<string>((_resolve, reject) => { rejectFirst = reject; });
      return new Promise<string>((resolve) => { resolveSecond = resolve; });
    });

    const first = runSingleFlight(slot, read);
    const postWrite = runSingleFlight(slot, read, { queueIfBusy: true });
    await Promise.resolve();
    rejectFirst(new Error('read failed'));
    await expect(first).rejects.toThrow('read failed');
    await Promise.resolve();
    expect(read).toHaveBeenCalledTimes(2);
    resolveSecond('fresh after failure');
    await expect(postWrite).resolves.toBe('fresh after failure');
  });
});
