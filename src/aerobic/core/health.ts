import type { AerobicLog, Readiness, Symptom } from './types';

/** Questions before a maximal test. `true` always means "yes, this applies to me". */
export const SCREEN_QUESTIONS = ['disease', 'warning', 'doctor', 'illness', 'injury', 'inactive', 'tired', 'youth'] as const;
export type ScreenQuestion = (typeof SCREEN_QUESTIONS)[number];
export type ScreenResult = 'clear' | 'doctor' | 'postpone' | 'build' | 'adult';

/**
 * Not a medical diagnosis: a filter that sends people to a doctor or to an easier start.
 * The order goes from the most serious answer to the least.
 */
export function screen(a: Partial<Record<ScreenQuestion, boolean>>): ScreenResult | null {
  if (a.disease || a.warning || a.doctor) return 'doctor';
  if (a.illness || a.injury) return 'postpone';
  if (SCREEN_QUESTIONS.some((q) => a[q] === undefined)) return null;
  if (a.inactive) return 'build';
  if (a.tired) return 'postpone';
  return a.youth ? 'adult' : 'clear';
}

const RED: Symptom[] = ['chest', 'dizzy', 'breath', 'palpitations'];
export const isRedFlag = (s: Symptom[] = []) => s.some((x) => RED.includes(x));

export type ReadinessLevel = 'go' | 'light' | 'easy' | 'stop' | 'rest';
export type ReadinessReason = 'redFlag' | 'illness' | 'pain' | 'veryLow' | 'low' | 'matchClose' | 'matchToday' | 'hardYesterday' | 'keyClose' | 'fine';
export interface ReadinessContext {
  /** Days since the last match, null when there was none in the last week. */
  sinceMatch: number | null;
  toMatch: number | null;
  sinceKey: number | null;
  /** Hardest effort of any logged session yesterday. */
  yesterdayRpe: number;
}
export interface ReadinessResult { level: ReadinessLevel; reasons: ReadinessReason[] }

/** Decides about today only. The program itself changes after the session, see adapt.ts. */
export function readiness(r: Readiness, c: ReadinessContext, key: boolean): ReadinessResult {
  if (isRedFlag(r.symptoms)) return { level: 'stop', reasons: ['redFlag'] };
  if (r.symptoms.includes('illness')) return { level: 'rest', reasons: ['illness'] };
  if (r.symptoms.includes('pain')) return { level: 'rest', reasons: ['pain'] };
  if (c.sinceMatch === 0 || c.toMatch === 0) return { level: 'rest', reasons: ['matchToday'] };
  const marks = [r.sleep, r.fatigue, r.legs, r.mood];
  const mean = marks.reduce((s, x) => s + x, 0) / marks.length;
  const reasons: ReadinessReason[] = [];
  if (mean <= 2 || marks.filter((x) => x === 1).length >= 2) reasons.push('veryLow');
  if (key && ((c.sinceMatch !== null && c.sinceMatch < 3) || (c.toMatch !== null && c.toMatch < 2))) reasons.push('matchClose');
  if (key && c.sinceKey !== null && c.sinceKey < 2) reasons.push('keyClose');
  if (reasons.length) return { level: 'easy', reasons };
  if (mean < 3) reasons.push('low');
  if (key && c.yesterdayRpe >= 8) reasons.push('hardYesterday');
  return reasons.length ? { level: 'light', reasons } : { level: 'go', reasons: ['fine'] };
}

export const hardestOn = (logs: Pick<AerobicLog, 'day' | 'rpe'>[], day: string) => Math.max(0, ...logs.filter((l) => l.day === day).map((l) => l.rpe));
