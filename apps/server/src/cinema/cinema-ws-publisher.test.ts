import { describe, expect, it, vi } from 'vitest';
import { ManualScheduler } from '@quiz/live-adapters';
import { CinemaWsPublisher } from './cinema-ws-publisher';

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));

describe('CinemaWsPublisher', () => {
  it('coalesces public/admin changes into one flush no later than 50 ms', async () => {
    const scheduler = new ManualScheduler(1_000);
    const sendState = vi.fn();
    const sendAdmin = vi.fn();
    const publisher = new CinemaWsPublisher({ scheduler, enabled: true, sendState, sendAdmin });
    publisher.publish('all');
    publisher.publish('state');
    publisher.publish('admin');

    scheduler.advance(49);
    await settle();
    expect(sendState).not.toHaveBeenCalled();
    expect(sendAdmin).not.toHaveBeenCalled();
    scheduler.advance(1);
    await settle();
    expect(sendState).toHaveBeenCalledTimes(1);
    expect(sendAdmin).toHaveBeenCalledTimes(1);
    publisher.dispose();
  });

  it('limits like-driven public pushes to 4/s and admin-like pushes to 1/s', async () => {
    const scheduler = new ManualScheduler(0);
    const publicTimes: number[] = [];
    const adminTimes: number[] = [];
    const publisher = new CinemaWsPublisher({
      scheduler,
      enabled: true,
      sendState: () => { publicTimes.push(scheduler.now()); },
      sendAdmin: () => { adminTimes.push(scheduler.now()); },
    });
    publisher.noteFullPublicSnapshot();
    publisher.noteFullAdminSnapshot();

    for (let tick = 0; tick < 20; tick += 1) {
      publisher.publish('likes');
      scheduler.advance(50);
      await settle();
    }

    expect(publicTimes.length).toBe(4);
    expect(publicTimes.every((at, index) => index === 0 || at - publicTimes[index - 1]! >= 250)).toBe(true);
    expect(adminTimes.length).toBe(1);
    publisher.dispose();
  });

  it('sends a public keepalive after five seconds without an admin message', async () => {
    const scheduler = new ManualScheduler(5_000);
    const sendState = vi.fn();
    const sendAdmin = vi.fn();
    const publisher = new CinemaWsPublisher({ scheduler, enabled: true, sendState, sendAdmin });
    scheduler.advance(5_000);
    await settle();
    expect(sendState).toHaveBeenCalledTimes(1);
    expect(sendState).toHaveBeenCalledWith(false);
    expect(sendAdmin).not.toHaveBeenCalled();
    publisher.dispose();
  });
});
