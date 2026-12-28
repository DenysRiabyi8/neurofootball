import { addDays, dayKey } from '@/utils/date';

/** Days in a row with training. Today without training does not break the streak yet. */
export function currentStreak(timestamps: number[], now = Date.now()) {
  const days = new Set(timestamps.map((t) => dayKey(t)));
  let cursor = days.has(dayKey(now)) ? now : addDays(now, -1);
  let n = 0;
  while (days.has(dayKey(cursor))) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

export function longestStreak(timestamps: number[]) {
  const sorted = [...timestamps].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  let prev: string | null = null;
  for (const t of sorted) {
    const day = dayKey(t);
    if (day === prev) continue;
    run = prev !== null && dayKey(addDays(t, -1)) === prev ? run + 1 : 1;
    prev = day;
    best = Math.max(best, run);
  }
  return best;
}
