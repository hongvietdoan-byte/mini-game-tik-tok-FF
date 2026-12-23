export function runSingleFlight<T>(slot: { current: Promise<T> | null }, operation: () => Promise<T>): Promise<T> {
  if (slot.current) return slot.current;
  const pending = Promise.resolve().then(operation);
  slot.current = pending;
  const release = () => {
    if (slot.current === pending) slot.current = null;
  };
  void pending.then(release, release);
  return pending;
}
