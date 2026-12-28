import { daysBetween, mondayOf, shiftDay } from './days';
import type { AerobicLog, AerobicPlan, AerobicTest } from './types';

export interface WeekPoint { week: string; run: number; other: number; metres: number; minutes: number }

/** Calendar weeks from Monday, the current one last. Weeks without training stay as zeros. */
export function weeklyLoad(logs: AerobicLog[], weeks: number, today: string): WeekPoint[] {
  const first = shiftDay(mondayOf(today), -7 * (weeks - 1));
  const out: WeekPoint[] = Array.from({ length: weeks }, (_, i) => ({ week: shiftDay(first, i * 7), run: 0, other: 0, metres: 0, minutes: 0 }));
  for (const l of logs) {
    const p = out[Math.floor(daysBetween(first, l.day) / 7)];
    if (!p || l.day < first) continue;
    p[l.kind === 'run' ? 'run' : 'other'] += l.load;
    p.metres += l.metres ?? 0;
    p.minutes += l.minutes;
  }
  return out;
}

/** Completed against due up to today. Today counts only when it is done. */
export function adherence(plan: AerobicPlan, logs: AerobicLog[], tests: AerobicTest[], today: string) {
  const ids = doneIds(plan, logs, tests);
  const due = plan.sessions.filter((s) => s.day < today || ids.has(s.id));
  const done = due.filter((s) => ids.has(s.id)).length;
  return { done, due: due.length, percent: due.length ? Math.round((done / due.length) * 100) : null, total: plan.sessions.length };
}

export function doneIds(plan: AerobicPlan, logs: AerobicLog[], tests: AerobicTest[]) {
  const ids = new Set(logs.filter((l) => l.planId === plan.id && l.plannedId).map((l) => l.plannedId!));
  // Any test close to the planned day counts as the planned one
  for (const s of plan.sessions) if (s.kind === 'test' && tests.some((x) => x.at >= plan.createdAt && Math.abs(daysBetween(x.day, s.day)) <= 3)) ids.add(s.id);
  return ids;
}

export const planEnd = (plan: AerobicPlan) => shiftDay(plan.start, plan.weeks * 7 - 1);
