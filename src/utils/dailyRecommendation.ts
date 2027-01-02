const MS_PER_DAY = 86_400_000;
const PREFERRED_STRIDES = [17, 19, 23, 13, 11, 7, 5, 3, 1] as const;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = x % y;
    x = y;
    y = t;
  }
  return x;
}

/** Format a local calendar date key as YYYY-MM-DD (switches at local midnight, not UTC). */
export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Compute a DST-safe integer day index from the local calendar date. */
export function getLocalDayIndex(date: Date = new Date()): number {
  return Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / MS_PER_DAY
  );
}

/** Pick a stride coprime to n so consecutive days cycle through all n items without early repeats. */
export function pickCoprimeStride(n: number): number {
  const size = Math.trunc(n);
  if (size <= 1) return 1;
  for (const candidate of PREFERRED_STRIDES) {
    if (candidate < size && gcd(candidate, size) === 1) {
      return candidate;
    }
  }
  for (let candidate = 2; candidate < size; candidate += 1) {
    if (gcd(candidate, size) === 1) {
      return candidate;
    }
  }
  return 1;
}

/** Deterministically pick today's featured origami model ID using a coprime daily stride. */
export function getDailyRecommendedModelId<T extends string>(
  order: readonly T[],
  date: Date = new Date()
): T {
  const n = order.length;
  if (n === 0) {
    throw new Error('Daily recommendation order must not be empty');
  }
  const dayIndex = getLocalDayIndex(date);
  const stride = pickCoprimeStride(n);
  const idx = (((dayIndex * stride) % n) + n) % n;
  return order[idx];
}

/** Format the compact Hero eyebrow label for the local date. */
export function formatDailyRecommendLabel(date: Date = new Date()): string {
  return `今日推薦 · ${date.getMonth() + 1}月${date.getDate()}日`;
}
