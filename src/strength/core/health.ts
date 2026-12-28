import { isRedFlag } from '@/aerobic/core/health';
import type { Readiness } from '@/aerobic/core/types';

export type LiftReadyLevel = 'go' | 'light' | 'rest' | 'stop';
export type LiftReadyReason = 'redFlag' | 'illness' | 'pain' | 'matchToday' | 'veryLow' | 'low' | 'matchClose' | 'hardYesterday' | 'liftClose' | 'fine';
export interface LiftContext { sinceMatch: number | null; toMatch: number | null; sinceLift: number | null; yesterdayRpe: number }
export interface LiftReadiness { level: LiftReadyLevel; reasons: LiftReadyReason[]; cut: number }

/** Decides about today only. The marks are the same as before a run, the limits are our own. */
export function liftReadiness(r: Readiness, c: LiftContext): LiftReadiness {
  const make = (level: LiftReadyLevel, reasons: LiftReadyReason[], cut = 1): LiftReadiness => ({ level, reasons, cut });
  if (isRedFlag(r.symptoms)) return make('stop', ['redFlag']);
  if (r.symptoms.includes('illness')) return make('rest', ['illness']);
  if (r.symptoms.includes('pain')) return make('rest', ['pain']);
  if (c.sinceMatch === 0 || c.toMatch === 0) return make('rest', ['matchToday']);
  const marks = [r.sleep, r.fatigue, r.legs, r.mood];
  const mean = marks.reduce((s, x) => s + x, 0) / marks.length;
  const veryLow = mean <= 2 || marks.filter((x) => x === 1).length >= 2;
  const reasons: LiftReadyReason[] = [];
  if (veryLow) reasons.push('veryLow');
  else if (mean < 3) reasons.push('low');
  if ((c.sinceMatch !== null && c.sinceMatch < 3) || (c.toMatch !== null && c.toMatch < 2)) reasons.push('matchClose');
  if (c.sinceLift !== null && c.sinceLift < 2) reasons.push('liftClose');
  if (c.yesterdayRpe >= 8) reasons.push('hardYesterday');
  return reasons.length ? make('light', reasons, veryLow ? 0.9 : 1) : make('go', ['fine']);
}
