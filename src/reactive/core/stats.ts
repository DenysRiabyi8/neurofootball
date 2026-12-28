import { daysBetween } from '@/aerobic/core/days';
import { REACTIVE } from './levels';
import { summariseSelf } from './progression';
import { GOAL_EXERCISES } from './programs';
import type { LoadAdvice } from './load';
import { type Ability, GOALS, type Level, type LevelState, REACTIVE_IDS, type ReactiveExerciseId, type ReactiveGoal, type ReactiveItemResult, type ReactiveMode, type ReactivePersonalBest, type ReactiveProfile, type ReactiveTrainingSession } from './types';

export type Row = ReactiveItemResult & { sessionId: string; at: number; day: string; mode: ReactiveMode };
export const rowsOf = (sessions: ReactiveTrainingSession[]): Row[] =>
  sessions.flatMap((s) => s.items.map((i) => ({ ...i, sessionId: s.id, at: s.at, day: s.day, mode: s.mode }))).sort((a, b) => a.at - b.at);

/** Fewer answers than this are too few for a record. */
export const BEST_TASKS = 20;
export function personalBests(rows: Row[]): ReactivePersonalBest[] {
  const best = new Map<string, ReactivePersonalBest>();
  for (const r of rows) {
    const m = r.metrics;
    if (!m || m.trials < BEST_TASKS) continue;
    const key = `${r.exercise}:${r.level}`;
    const old = best.get(key);
    // Accuracy decides. Speed only separates equal accuracy
    const better = !old || m.accuracy > old.accuracy || (m.accuracy === old.accuracy && (m.rtMedian ?? Infinity) < (old.rtMedian ?? Infinity));
    if (better) best.set(key, { exercise: r.exercise, level: r.level, accuracy: m.accuracy, rtMedian: m.rtMedian, sessionId: r.sessionId, day: r.day });
  }
  return [...best.values()].sort((a, b) => REACTIVE_IDS.indexOf(a.exercise) - REACTIVE_IDS.indexOf(b.exercise) || b.level - a.level);
}

export const inDays = <T extends { day: string }>(xs: T[], today: string, days: number) => xs.filter((x) => {
  const n = daysBetween(x.day, today);
  return n >= 0 && n < days;
});

export type TrendKey = 'accuracy' | 'rt' | 'errors' | 'decisions' | 'technique' | 'losses';
/** One line shows one exercise on one level, because other levels are other tasks. */
export function trend(rows: Row[], exercise: ReactiveExerciseId, level: Level, key: TrendKey) {
  return rows.filter((r) => r.exercise === exercise && r.level === level).flatMap((r) => {
    const m = r.metrics;
    const s = summariseSelf(r.rounds);
    const value = key === 'accuracy' ? m?.accuracy : key === 'rt' ? m?.rtMedian : key === 'errors' ? (m && m.trials ? ((m.trials - m.correct) / m.trials) * 100 : null) : s?.[key];
    return value === null || value === undefined ? [] : [{ id: `${r.sessionId}:${r.at}`, at: r.at, day: r.day, value: Math.round(value * 10) / 10 }];
  });
}

export const levelShare = (s: LevelState) => Math.round((((s.level - 1) * 3 + s.step + 1) / 15) * 100);
/** How far the player has come through the levels. It describes this app and nothing else. */
export function abilityProfile(profile: ReactiveProfile, rows: Row[], mode: ReactiveMode): { ability: Ability; share: number | null }[] {
  const trained = new Set(rows.filter((r) => r.mode === mode).map((r) => r.exercise));
  return (['decision', 'flexibility', 'attention', 'inhibition', 'space', 'dual'] as const).map((ability) => {
    const used = REACTIVE_IDS.filter((id) => trained.has(id) && (ability === 'dual' || id !== 'chaos-football') && REACTIVE[id].abilities.includes(ability));
    return { ability, share: used.length ? Math.round(used.reduce((n, id) => n + levelShare(profile.levels[mode][id]), 0) / used.length) : null };
  });
}

/** Overall position: the median level of the exercises, so one of them cannot lift the rest. */
export function overallLevel(levels: Record<ReactiveExerciseId, LevelState>): Level {
  return REACTIVE_IDS.map((id) => levels[id].level).sort()[REACTIVE_IDS.length >> 1]!;
}

export type Next = { kind: 'assess' } | { kind: 'ready'; id: 'prematch' | 'low-load' } | { kind: 'goal'; goal: ReactiveGoal; why: 'new' | 'low' | 'old' } | { kind: 'recovery' };
/** What to do next. It never puts a hard session on a loaded day. */
export function nextTraining(x: { profile: ReactiveProfile; rows: Row[]; mode: ReactiveMode; assessed: boolean; load: LoadAdvice; today: string }): Next {
  const { rows, load, profile, mode } = x;
  if (load.level === 'activation') return { kind: 'ready', id: 'prematch' };
  const last = rows.at(-1);
  if (last && daysBetween(last.day, x.today) <= 1 && rows.some((r) => r.sessionId === last.sessionId && r.decision.action === 'recovery')) return { kind: 'recovery' };
  if (load.level === 'light') return { kind: 'ready', id: 'low-load' };
  if (!x.assessed && !rows.length) return { kind: 'assess' };
  const own = rows.filter((r) => r.mode === mode);
  const lastAt = (id: ReactiveExerciseId) => own.findLast((r) => r.exercise === id)?.at ?? 0;
  const goals = GOALS.filter((g) => g !== 'complex').map((goal) => {
    const main = GOAL_EXERCISES[goal].slice(0, 2);
    return { goal, at: Math.min(...main.map(lastAt)), level: main.reduce((n, id) => n + levelShare(profile.levels[mode][id]), 0) / 2 };
  });
  const fresh = goals.find((g) => g.at === 0);
  if (fresh) return { kind: 'goal', goal: fresh.goal, why: 'new' };
  const lowest = [...goals].sort((a, b) => a.level - b.level)[0]!;
  const oldest = [...goals].sort((a, b) => a.at - b.at)[0]!;
  return lowest.level + 10 < oldest.level ? { kind: 'goal', goal: lowest.goal, why: 'low' } : { kind: 'goal', goal: oldest.goal, why: 'old' };
}

/** Goals that lag behind the most, for the next cycle. */
export const weakGoals = (profile: ReactiveProfile, mode: ReactiveMode, n = 2): ReactiveGoal[] =>
  GOALS.filter((g) => g !== 'complex').map((goal) => ({ goal, level: GOAL_EXERCISES[goal].slice(0, 2).reduce((a, id) => a + levelShare(profile.levels[mode][id]), 0) })).sort((a, b) => a.level - b.level).slice(0, n).map((x) => x.goal);
