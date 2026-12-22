const ENTER_STEP_MS = 140;
const ENTER_MAX_SPREAD_MS = 3_500;

function scatter(value: string) {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) hash = Math.imul(hash ^ value.charCodeAt(index), 16777619);
  return hash >>> 0;
}

/**
 * Máy chủ xếp ghế theo nhịp 5 giây nên nhiều người vào cùng lúc. Rải họ ra, xen kẽ vị trí,
 * trong vòng 3,5 giây; người đang ngồi giữ nguyên độ trễ cũ để không chạy lại hiệu ứng.
 */
export function cinemaEnterDelays(previous: ReadonlyMap<string, number>, keys: readonly string[]): Map<string, number> {
  const next = new Map<string, number>();
  const entering = keys.filter((key) => !previous.has(key));
  for (const key of keys) if (previous.has(key)) next.set(key, previous.get(key)!);
  const step = Math.min(ENTER_STEP_MS, ENTER_MAX_SPREAD_MS / Math.max(1, entering.length));
  [...entering].sort((left, right) => scatter(left) - scatter(right) || (left < right ? -1 : 1))
    .forEach((key, index) => next.set(key, Math.round(index * step)));
  return next;
}
