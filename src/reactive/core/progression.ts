import type { LevelState, ProgressionAction, ProgressionReason, ReactiveExerciseId, ReactiveExerciseSettings, ReactiveItemResult, ReactiveMode, ReactiveProgressionDecision, ReactiveRoundResult, ReactiveSelfAssessment, ScreenMetrics, StepChange } from './types';
import { lastStep } from './levels';

/** Limits of the product. No study gives a proven rate of progression for such tasks. */
export const LIMITS = {
  minTasks: 12, high: 85, ok: 75, mid: 55, worse: 5,
  hardEffort: 8, tiredEffort: 9,
  lossesGood: 2, lossesBad: 5, techniqueGood: 3.5, techniqueBad: 2, decisionsGood: 2.5, decisionsBad: 1.5,
} as const;

export function stepUp(id: ReactiveExerciseId, from: LevelState, s: ReactiveExerciseSettings): { to: LevelState; changed: StepChange } {
  if (from.step === 0) return { to: { ...from, step: 1 }, changed: 'tempo' };
  if (from.step === 1) return { to: { ...from, step: 2 }, changed: lastStep(id, from.level, s) };
  if (from.level === 5) return { to: from, changed: null };
  return { to: { level: (from.level + 1) as LevelState['level'], step: 0 }, changed: 'level' };
}
export function stepDown(id: ReactiveExerciseId, from: LevelState, s: ReactiveExerciseSettings): { to: LevelState; changed: StepChange } {
  if (from.step === 2) return { to: { ...from, step: 1 }, changed: lastStep(id, from.level, s) };
  if (from.step === 1) return { to: { ...from, step: 0 }, changed: 'tempo' };
  if (from.level === 1) return { to: from, changed: null };
  return { to: { level: (from.level - 1) as LevelState['level'], step: 1 }, changed: 'level' };
}

export interface SelfSummary { rounds: number; decisions: number; losses: number; technique: number; wrong: number | null; cognitive: number | null; physical: number | null }
export function summariseSelf(rounds: Pick<ReactiveRoundResult, 'self'>[]): SelfSummary | null {
  const xs = rounds.flatMap((r) => (r.self ? [r.self] : []));
  if (!xs.length) return null;
  const mean = (f: (x: ReactiveSelfAssessment) => number | undefined) => {
    const v = xs.map(f).filter((x) => x !== undefined);
    return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null;
  };
  return { rounds: xs.length, decisions: mean((x) => x.decisions)!, losses: mean((x) => x.losses)!, technique: mean((x) => x.technique)!, wrong: mean((x) => x.wrong), cognitive: mean((x) => x.cognitive), physical: mean((x) => x.physical) };
}

export type Quality = 'good' | 'ok' | 'mid' | 'low' | 'unknown';
type Rated = Pick<ReactiveItemResult, 'metrics' | 'rounds'>;
export function rate(mode: ReactiveMode, r: Rated): { quality: Quality; reasons: ProgressionReason[] } {
  return mode === 'screen' ? rateScreen(r.metrics) : rateBall(summariseSelf(r.rounds));
}
function rateScreen(m: ScreenMetrics | null): { quality: Quality; reasons: ProgressionReason[] } {
  if (!m || m.trials < LIMITS.minTasks) return { quality: 'unknown', reasons: ['fewTasks'] };
  if (m.accuracy >= LIMITS.high) return { quality: 'good', reasons: [] };
  if (m.accuracy >= LIMITS.ok) return { quality: 'ok', reasons: ['okAccuracy'] };
  return m.accuracy >= LIMITS.mid ? { quality: 'mid', reasons: ['midAccuracy'] } : { quality: 'low', reasons: ['lowAccuracy'] };
}
function rateBall(s: SelfSummary | null): { quality: Quality; reasons: ProgressionReason[] } {
  if (!s) return { quality: 'unknown', reasons: ['noSelf'] };
  const bad: ProgressionReason[] = [];
  if (s.losses >= LIMITS.lossesBad) bad.push('losses');
  if (s.technique <= LIMITS.techniqueBad) bad.push('technique');
  if (s.decisions <= LIMITS.decisionsBad) bad.push('decisions');
  if (bad.length) return { quality: bad.length > 1 ? 'low' : 'mid', reasons: bad };
  const weak: ProgressionReason[] = [];
  if (s.losses > LIMITS.lossesGood) weak.push('losses');
  if (s.technique < LIMITS.techniqueGood) weak.push('technique');
  if (s.decisions < LIMITS.decisionsGood) weak.push('decisions');
  return weak.length ? { quality: 'ok', reasons: weak } : { quality: 'good', reasons: [] };
}

export interface DecideInput {
  exercise: ReactiveExerciseId;
  mode: ReactiveMode;
  from: LevelState;
  settings: ReactiveExerciseSettings;
  auto: boolean;
  now: Rated;
  /** Earlier results of the same exercise, mode, level and step. The newest is first. */
  before: Rated[];
  /** 0 to 10 for the whole session, by the player. */
  cognitive: number | null;
  physical: number | null;
  /** Mental effort of the session before this one. */
  lastCognitive: number | null;
}

export function decide(x: DecideInput): ReactiveProgressionDecision {
  const { from, before, mode } = x;
  const same = (action: ProgressionAction, reasons: ProgressionReason[]): ReactiveProgressionDecision => ({ action, reasons, from, to: from, changed: null });
  if (!x.auto) return same('maintain', ['manual']);
  const { quality, reasons } = rate(mode, x.now);
  if (quality === 'unknown') return same('maintain', reasons);

  const effort = x.cognitive ?? 0;
  if (effort >= LIMITS.tiredEffort || (x.physical ?? 0) >= LIMITS.tiredEffort) return same('recovery', ['tired']);
  if (effort >= LIMITS.hardEffort && (x.lastCognitive ?? 0) >= LIMITS.hardEffort) return same('recovery', ['twoHard']);

  const last = before[0] ? rate(mode, before[0]).quality : null;
  if (quality === 'low' || (quality === 'mid' && (last === 'mid' || last === 'low'))) {
    const down = stepDown(x.exercise, from, x.settings);
    return down.changed ? { action: 'regress', reasons, from, ...down } : same('repeat', [...reasons, 'bottom']);
  }
  if (quality === 'mid') return same('repeat', reasons);

  const a = x.now.metrics;
  const b = before[0]?.metrics;
  if (a && b && a.rtMedian !== null && b.rtMedian !== null && a.rtMedian < b.rtMedian && b.accuracy - a.accuracy >= LIMITS.worse) return same('maintain', ['fasterButWorse']);
  if (quality === 'ok') return same('maintain', reasons);
  if (effort >= LIMITS.hardEffort) return same('maintain', ['hard']);
  if (last !== 'good') return same('maintain', [mode === 'screen' ? 'highOnce' : 'controlOnce']);
  const up = stepUp(x.exercise, from, x.settings);
  return up.changed ? { action: 'progress', reasons: [mode === 'screen' ? 'highStable' : 'controlStable'], from, ...up } : same('maintain', ['top']);
}
