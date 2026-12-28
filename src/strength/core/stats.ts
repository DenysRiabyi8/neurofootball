import { daysBetween, shiftDay } from '@/aerobic/core/days';
import { EXERCISES, type ExerciseId } from './exercises';
import { maxFromSet } from './adapt';
import type { StrengthLog, StrengthPlan, StrengthTest } from './types';

export const strengthEnd = (plan: StrengthPlan) => shiftDay(plan.start, plan.weeks * 7 - 1);

export function strengthDone(plan: StrengthPlan, logs: StrengthLog[], tests: StrengthTest[]) {
  const ids = new Set(logs.filter((l) => l.planId === plan.id && l.plannedId).map((l) => l.plannedId!));
  for (const s of plan.sessions) if (s.kind === 'test' && tests.some((x) => x.at >= plan.createdAt && Math.abs(daysBetween(x.day, s.day)) <= 3)) ids.add(s.id);
  return ids;
}
export function strengthAdherence(plan: StrengthPlan, done: Set<string>, today: string) {
  const due = plan.sessions.filter((s) => s.day < today || done.has(s.id));
  const n = due.filter((s) => done.has(s.id)).length;
  return { done: n, due: due.length, percent: due.length ? Math.round((n / due.length) * 100) : null };
}

export interface TrendPoint { id: string; at: number; day: string; value: number }
/** Best estimate of the maximum in every session. Different exercises never share a line. */
export function liftTrend(logs: StrengthLog[], id: ExerciseId, bodyMass: number): TrendPoint[] {
  const body = EXERCISES[id].load === 'belt' ? bodyMass : 0;
  return logs.flatMap((l) => {
    const sets = l.items.filter((i) => i.exerciseId === id).flatMap((i) => i.sets);
    const value = Math.max(0, ...sets.map((s) => maxFromSet(s, body) ?? 0));
    return value > 0 ? [{ id: l.id, at: l.at, day: l.day, value }] : [];
  }).sort((a, b) => a.at - b.at);
}
/** Kilograms moved. Dumbbells count twice when both hands work. */
export const tonnage = (items: StrengthLog['items']) =>
  Math.round(items.reduce((sum, i) => {
    const { load, sided, jump } = EXERCISES[i.exerciseId];
    if (load === 'none' || jump) return sum;
    // Goblet squats and hip thrusts use one weight, other dumbbell work uses two
    const hands = load === 'hand' && !['goblet', 'dbthrust', 'dbrow', 'calfload'].includes(i.exerciseId) ? 2 : 1;
    return sum + i.sets.reduce((s, x) => s + (x.load ?? 0) * x.reps, 0) * hands * (sided ? 2 : 1);
  }, 0));

/** Strength next to everything else, in the weeks of the running statistics. */
export const strengthWeeks = (logs: StrengthLog[], other: { week: string; run: number; other: number }[]) =>
  other.map((w) => ({ week: w.week, other: w.run + w.other, strength: logs.filter((l) => l.day >= w.week && daysBetween(w.week, l.day) < 7).reduce((s, l) => s + l.load, 0) }));
