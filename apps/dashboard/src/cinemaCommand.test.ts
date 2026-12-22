import { describe, expect, it, vi } from 'vitest';
import { sendWithSingleStaleRevisionRetry } from './cinemaCommand';

describe('sendWithSingleStaleRevisionRetry', () => {
  it('refreshes the shared revision and retries once after a stale acknowledgement', async () => {
    const send = vi.fn()
      .mockResolvedValueOnce({ ok: false, code: 'STALE_REVISION', message: 'Stale' })
      .mockResolvedValueOnce({ ok: true });
    const refresh = vi.fn().mockResolvedValue({ revision: 8 });
    const applyFreshState = vi.fn();

    await expect(sendWithSingleStaleRevisionRetry(7, send, refresh, applyFreshState, () => false))
      .resolves.toEqual({ ok: true });

    expect(send.mock.calls.map(([revision]) => revision)).toEqual([7, 8]);
    expect(refresh).toHaveBeenCalledOnce();
    expect(applyFreshState).toHaveBeenCalledWith({ revision: 8 });
  });

  it('surfaces a second stale acknowledgement without retrying again', async () => {
    const send = vi.fn().mockResolvedValue({ ok: false, code: 'STALE_REVISION', message: 'Vẫn cũ' });
    const refresh = vi.fn().mockResolvedValue({ revision: 8 });

    await expect(sendWithSingleStaleRevisionRetry(7, send, refresh, () => undefined, () => false))
      .rejects.toThrow('Vẫn cũ');

    expect(send).toHaveBeenCalledTimes(2);
    expect(refresh).toHaveBeenCalledOnce();
  });

  it('retries one stale party command and starts the party exactly once', async () => {
    let partyStarts = 0;
    const sendParty = vi.fn(async (revision: number) => {
      if (revision === 7) throw Object.assign(new Error('Stale'), { code: 'STALE_REVISION' });
      partyStarts += 1;
      return { ok: true };
    });
    const refresh = vi.fn().mockResolvedValue({ revision: 8 });
    const applyFreshState = vi.fn();

    await expect(sendWithSingleStaleRevisionRetry(7, sendParty, refresh, applyFreshState,
      (error) => typeof error === 'object' && error !== null && 'code' in error && error.code === 'STALE_REVISION'))
      .resolves.toEqual({ ok: true });

    expect(sendParty.mock.calls.map(([revision]) => revision)).toEqual([7, 8]);
    expect(refresh).toHaveBeenCalledOnce();
    expect(applyFreshState).toHaveBeenCalledWith({ revision: 8 });
    expect(partyStarts).toBe(1);
  });
});
