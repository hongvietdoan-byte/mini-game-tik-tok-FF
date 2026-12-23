export type SingleFlightSlot<T> = {
  current: Promise<T> | null;
  queued: Promise<T> | null;
};

function startSingleFlight<T>(slot: SingleFlightSlot<T>, operation: () => Promise<T>): Promise<T> {
  const pending = Promise.resolve().then(operation);
  slot.current = pending;
  const release = () => {
    if (slot.current === pending) slot.current = null;
  };
  void pending.then(release, release);
  return pending;
}

export function runSingleFlight<T>(
  slot: SingleFlightSlot<T>,
  operation: () => Promise<T>,
  options: { queueIfBusy?: boolean } = {},
): Promise<T> {
  if (!slot.current) {
    if (slot.queued) return slot.queued;
    return startSingleFlight(slot, operation);
  }
  if (!options.queueIfBusy) return slot.current;
  if (slot.queued) return slot.queued;

  let queued: Promise<T>;
  const runQueued = () => {
    if (slot.queued === queued) slot.queued = null;
    return startSingleFlight(slot, operation);
  };
  queued = slot.current.then(runQueued, runQueued);
  slot.queued = queued;
  const releaseQueue = () => {
    if (slot.queued === queued) slot.queued = null;
  };
  void queued.then(releaseQueue, releaseQueue);
  return queued;
}
