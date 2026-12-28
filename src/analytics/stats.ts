import { EXERCISES, exercisesOf } from '@/config/exercises';
import { mean } from '@/engine/scoring';
import type { Ability, ExerciseId, ExerciseResult, Level, ModuleId, PersonalBest } from '@/types';
import { addDays, dayKey } from '@/utils/date';

/** Fewer tasks than this is too little for a record. */
const MIN_TASKS = 3;

const better = (a: Pick<PersonalBest, 'accuracy' | 'rtMedian'>, b: Pick<PersonalBest, 'accuracy' | 'rtMedian'>) =>
  a.accuracy !== b.accuracy ? a.accuracy > b.accuracy : (a.rtMedian ?? Infinity) < (b.rtMedian ?? Infinity);

/** Best result per exercise and level: accuracy first, then reaction time. */
export function personalBests(results: ExerciseResult[]): PersonalBest[] {
  const best = new Map<string, PersonalBest>();
  for (const r of [...results].sort((a, b) => a.finishedAt - b.finishedAt)) {
    if (r.accuracy === null || r.tasks < MIN_TASKS) continue;
    const key = `${r.exerciseId}:${r.level}`;
    const c: PersonalBest = { exerciseId: r.exerciseId, level: r.level, accuracy: r.accuracy, rtMedian: r.rtMedian, resultId: r.id, achievedAt: r.finishedAt };
    const old = best.get(key);
    if (!old || better(c, old)) best.set(key, c);
  }
  return [...best.values()].sort((a, b) => b.achievedAt - a.achievedAt);
}

/** A record needs an earlier result to beat. */
export const isNewBest = (r: ExerciseResult, history: ExerciseResult[]) =>
  history.some((h) => h.id !== r.id && h.exerciseId === r.exerciseId && h.level === r.level && h.accuracy !== null) &&
  personalBests([...history.filter((h) => h.id !== r.id), r]).some((b) => b.resultId === r.id);

export const inLastDays = (results: ExerciseResult[], days: number, now = Date.now()) => {
  const from = new Date(addDays(now, -(days - 1))).setHours(0, 0, 0, 0);
  return results.filter((r) => r.finishedAt >= from);
};

export interface DayPoint { day: string; ts: number; accuracy: number | null; reaction: number | null; minutes: number }
export function daily(results: ExerciseResult[], days: number, now = Date.now()): DayPoint[] {
  const by = Map.groupBy ? Map.groupBy(results, (r) => dayKey(r.finishedAt)) : groupBy(results, (r) => dayKey(r.finishedAt));
  return Array.from({ length: days }, (_, i) => {
    const ts = addDays(now, i - days + 1);
    const day = dayKey(ts);
    const rs = by.get(day) ?? [];
    const round = (v: number | undefined) => (v === undefined ? null : Math.round(v));
    return {
      day, ts,
      accuracy: round(mean(rs.flatMap((r) => (r.accuracy === null ? [] : [r.accuracy])))),
      reaction: round(mean(rs.flatMap((r) => (r.rtMedian === undefined ? [] : [r.rtMedian])))),
      minutes: Math.round(rs.reduce((s, r) => s + r.durationMs, 0) / 6000) / 10,
    };
  });
}

function groupBy<T>(xs: T[], key: (x: T) => string) {
  const m = new Map<string, T[]>();
  for (const x of xs) m.set(key(x), [...(m.get(key(x)) ?? []), x]);
  return m;
}

/** In-game points of one result: level sets the range, accuracy the place inside it. */
const points = (r: ExerciseResult) => ((r.level - 1) * 15 + 40) * ((r.accuracy ?? 0) / 100);

export interface AbilityScore { ability: Ability; score: number; results: number }
/** Average of the last results that train the ability. A game score, not a scientific measure. */
export function abilityScores(results: ExerciseResult[], last = 10): AbilityScore[] {
  const sorted = results.filter((r) => r.accuracy !== null).sort((a, b) => b.finishedAt - a.finishedAt);
  const abilities = [...new Set(Object.values(EXERCISES).flatMap((e) => e.abilities))];
  return abilities
    .map((ability) => {
      const rs = sorted.filter((r) => EXERCISES[r.exerciseId].abilities.includes(ability)).slice(0, last);
      return { ability, score: Math.round(mean(rs.map(points)) ?? 0), results: rs.length };
    })
    .sort((a, b) => b.score - a.score);
}

/** Highest level completed with at least 80%, 0 when the exercise was never tried. */
export function reachedLevel(results: ExerciseResult[], id: ExerciseId): { tried: boolean; level: 0 | Level } {
  const own = results.filter((r) => r.exerciseId === id);
  const passed = own.filter((r) => (r.accuracy ?? 0) >= 80).map((r) => r.level);
  return { tried: own.length > 0, level: (passed.length ? Math.max(...passed) : 0) as 0 | Level };
}

/** Share of the module's levels completed. */
export function moduleProgress(results: ExerciseResult[], m: ModuleId) {
  const list = exercisesOf(m);
  return Math.round((100 * list.reduce((s, e) => s + reachedLevel(results, e.id).level, 0)) / (list.length * 5));
}

/** Level of the last training, one step up when the player has passed it. */
export function suggestedLevel(results: ExerciseResult[], id: ExerciseId): Level {
  const last = results.filter((r) => r.exerciseId === id).sort((a, b) => b.finishedAt - a.finishedAt)[0];
  return last?.level ?? 1;
}

/** The exercise not trained for the longest time; new ones first, in a fixed order. */
export function recommendedExercise(results: ExerciseResult[]): ExerciseId {
  const last = new Map<ExerciseId, number>();
  for (const r of results) last.set(r.exerciseId, Math.max(last.get(r.exerciseId) ?? 0, r.finishedAt));
  const phoneFirst = Object.values(EXERCISES);
  return phoneFirst.reduce((a, b) => ((last.get(b.id) ?? 0) < (last.get(a.id) ?? 0) ? b : a)).id;
}
