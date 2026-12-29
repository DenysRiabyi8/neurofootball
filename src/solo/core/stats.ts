import { daysBetween } from '@/aerobic/core/days';
import type { LoadAdvice } from '@/reactive/core/load';
import type { ReadyId } from './programs';
import { emptyShown } from './engine';
import { summarise } from './progression';
import { type Level, type LevelState, type Problem, SCENARIO_IDS, type ScenarioId, type Shown, type SimulationItemResult, type SimulationSession, type SoloFootballAssessmentResult, type SoloProfile } from './types';

export interface Row extends SimulationItemResult { sessionId: string; at: number; day: string; version: number }
/** Oldest first. */
export const rowsOf = (sessions: SimulationSession[]): Row[] => [...sessions].sort((a, b) => a.at - b.at).flatMap((s) => s.items.map((i) => ({ ...i, sessionId: s.id, at: s.at, day: s.day, version: s.version })));

/** Share of the way through the fifteen steps of a scenario. A training step, not a grade of the player. */
export const levelShare = (s: LevelState) => Math.round((((s.level - 1) * 3 + s.step) / 14) * 100);
export const overallLevel = (levels: Record<ScenarioId, LevelState>) => Math.max(1, Math.round(SCENARIO_IDS.reduce((n, id) => n + levels[id].level, 0) / SCENARIO_IDS.length)) as Level;

export const addShown = (a: Shown, b: Shown): Shown => Object.fromEntries((Object.keys(a) as (keyof Shown)[]).map((k) => [k, a[k] + b[k]])) as unknown as Shown;
export const shownOf = (items: Pick<SimulationItemResult, 'rounds'>[]) => items.flatMap((i) => i.rounds).reduce((n, r) => addShown(n, r.shown), emptyShown());
export const roundsOf = (s: Pick<SimulationSession, 'items'>) => s.items.reduce((n, i) => n + i.rounds.length, 0);

export type TrendKey = 'decisions' | 'control' | 'adaptability' | 'confidence';
/** One point per training: the mean of the player's own ratings on one level. */
export const trend = (rows: Row[], scenario: ScenarioId, level: Level, key: TrendKey) =>
  rows.filter((r) => r.scenario === scenario && r.level === level).flatMap((r) => {
    const value = summarise(r.rounds)[key];
    return value === null ? [] : [{ id: `${r.sessionId}${r.at}`, at: r.at, day: r.day, value: Math.round((key === 'decisions' ? value + 1 : value) * 10) / 10 }];
  });
export const inDays = <T extends { day: string }>(rows: T[], today: string, days: number) => rows.filter((r) => daysBetween(r.day, today) < days);

/** Lowest first. Ties go to the scenario trained longest ago. */
export function weakScenarios(p: Pick<SoloProfile, 'levels'>, rows: Row[] = []): ScenarioId[] {
  const last = (id: ScenarioId) => rows.findLast((r) => r.scenario === id)?.at ?? 0;
  return [...SCENARIO_IDS].sort((a, b) => levelShare(p.levels[a]) - levelShare(p.levels[b]) || last(a) - last(b));
}
/** The highest level finished with good own ratings, per scenario. */
export const bestLevels = (rows: Row[]) =>
  SCENARIO_IDS.flatMap((id) => {
    const best = rows.filter((r) => r.scenario === id && good(r)).sort((a, b) => b.level - a.level || a.at - b.at)[0];
    return best ? [{ scenario: id, level: best.level, day: best.day, sessionId: best.sessionId }] : [];
  });
const good = (r: Row) => {
  const s = summarise(r.rounds);
  return (s.decisions ?? 0) >= 3 && (s.control ?? 0) >= 4;
};

/** The most frequent difficulty of the last trainings. A guess where to look, not a finding. */
export function hintOf(rows: Row[], today: string): Problem | null {
  const problems = inDays(rows, today, 21).flatMap((r) => r.rounds.flatMap((x) => (x.self?.problem ? [x.self.problem] : [])));
  const [top] = [...new Set(problems)].map((p) => [p, problems.filter((x) => x === p).length] as const).sort((a, b) => b[1] - a[1]);
  return top && top[1] >= 3 ? top[0] : null;
}
/** Exercises of the other modules that work on the same difficulty. */
export const HELPS: Record<Problem, string> = {
  late: '/reactive/exercise/decision-override', wrong: '/reactive/exercise/priority-reaction', lost: '/reactive/actions', unclear: '/module/scanning', technique: '/reactive/actions', fast: '/reactive/exercise/dynamic-space', tired: '/aerobic', visibility: '/solo/calibration',
};

export type NextTraining = { kind: 'assess' } | { kind: 'ready'; id: ReadyId } | { kind: 'scenarios'; list: ScenarioId[]; why: 'new' | 'low' };
export function nextTraining(x: { profile: SoloProfile; rows: Row[]; tests: SoloFootballAssessmentResult[]; load: LoadAdvice }): NextTraining {
  if (x.load.level === 'activation') return { kind: 'ready', id: 'activation' };
  if (x.load.level === 'light') return { kind: 'ready', id: 'low-load' };
  if (!x.tests.length && !x.rows.length) return { kind: 'assess' };
  const fresh = SCENARIO_IDS.filter((id) => !x.rows.some((r) => r.scenario === id));
  return fresh.length ? { kind: 'scenarios', list: fresh.slice(0, 2), why: 'new' } : { kind: 'scenarios', list: weakScenarios(x.profile, x.rows).slice(0, 2), why: 'low' };
}
