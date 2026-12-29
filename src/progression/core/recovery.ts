import type { AerobicLog } from '@/aerobic/core/types';
import type { StrengthLog } from '@/strength/core/types';
import { EXERCISES, type ExerciseId } from '@/strength/core/exercises';
import { clamp, round } from './models';
import type { AerobicEntry, Activity, Flag, Level, Pain, PgDaily, Region, SetLog, StrengthDose, System } from './types';

export type Window = [from: number, to: number];
export type Cause = 'strength' | 'failure' | 'easy' | 'steady' | 'intervals' | 'match' | 'team';
export interface LoadEvent { at: number; cause: Cause; hours: Partial<Record<System, Window>> }
const HOUR = 3_600_000;
const scale = ([a, b]: Window, k: number): Window => [a * k, b * k];

/**
 * Hours after lifting. Without failure performance came back between 24 and 48 hours, with failure up to 24-48 hours later
 * (Morán-Navarro 2017), and after repeated maximal efforts within 72 hours (Thomas 2018).
 * Moderate volume, a careful beginner and pain change the window by our own coefficients.
 */
export function strengthWindow(x: { rir: number; sets: number; level: Level; fresh: boolean; fast: boolean }): { cause: Cause; window: Window } {
  const base: Window = x.fast ? [24, 48] : x.rir <= 0 ? [48, 72] : x.rir < 2 ? [36, 60] : [24, 48];
  const volume = x.sets > 6 ? 1.2 : x.sets <= 2 ? 0.75 : 1;
  // New exercises damage muscle most in the first weeks (Damas 2016)
  const level = x.fresh ? 1.25 : x.level === 'high' ? 0.95 : 1;
  return { cause: x.rir <= 0 && !x.fast ? 'failure' : 'strength', window: scale(base, volume * level) };
}
/** Cardiac autonomic recovery: up to 24 h after easy, 24-48 h after threshold, at least 48 h after hard work (Stanley 2013). */
export function aerobicWindow(rpe: number, minutes: number, level: Level): { cause: Cause; window: Window } {
  const cause: Cause = rpe >= 7 ? 'intervals' : rpe >= 5 ? 'steady' : 'easy';
  const base: Window = cause === 'intervals' ? [36, 60] : cause === 'steady' ? [24, 48] : minutes > 90 ? [20, 36] : minutes > 40 ? [12, 24] : [6, 18];
  return { cause, window: scale(base, level === 'high' ? 0.85 : level === 'trained' ? 0.95 : level === 'new' ? 1.1 : 1) };
}
const LOADS: Record<Activity, Region[]> = { run: ['legs'], bike: ['legs'], row: ['legs', 'upper'], swim: ['upper'], other: ['legs'] };

export const strengthEvent = (at: number, region: Region, dose: Pick<StrengthDose, 'variant'>, sets: SetLog[], level: Level, fresh: boolean): LoadEvent => {
  const worst = Math.min(...sets.map((x) => x.rir ?? 2));
  const { cause, window } = strengthWindow({ rir: sets.length ? worst : 4, sets: sets.length, level, fresh, fast: dose.variant === 'fast' });
  return { at, cause, hours: { [region]: window } };
};
export function aerobicEvent(at: number, activity: Activity, rpe: number, log: Pick<AerobicEntry, 'minutes'>, level: Level): LoadEvent {
  const { cause, window } = aerobicWindow(rpe, log.minutes, level);
  // Cycling has no landing impact, so muscles are ready sooner. Our own coefficient
  const muscle = scale(window, activity === 'bike' ? 0.8 : 1);
  return { at, cause, hours: { cardio: window, ...Object.fromEntries(LOADS[activity].map((r) => [r, muscle])) } };
}
const LEGS = new Set(['squat', 'hinge', 'thrust', 'single', 'ham', 'add', 'calf', 'jumpV', 'jumpH', 'reactive', 'loaded', 'iso']);
export const regionOf = (id: ExerciseId): Region => (LEGS.has(EXERCISES[id].slots[0] ?? '') ? 'legs' : 'upper');
/** Trainings from the strength and running sections count as well. */
export function outsideEvents(strLogs: StrengthLog[], aeroLogs: AerobicLog[], level: Level): LoadEvent[] {
  const lifted = strLogs.flatMap((l) => (['legs', 'upper'] as const).flatMap((region) => {
    const items = l.items.filter((i) => regionOf(i.exerciseId) === region);
    const sets = items.flatMap((i) => i.sets).map((x) => ({ load: x.load ?? 0, reps: x.reps, rir: x.rir }));
    return sets.length ? [strengthEvent(l.at, region, { variant: 'base' }, sets.length > 6 ? [...sets].slice(0, 6) : sets, level, false)] : [];
  }));
  const ran = aeroLogs.map((l): LoadEvent => {
    // Some players are still not fully recovered 72 hours after a match (Silva 2018)
    if (l.kind === 'match') return { at: l.at, cause: 'match', hours: { legs: [48, 72], cardio: [48, 72] } };
    const { cause, window } = aerobicWindow(l.rpe, l.minutes, level);
    return { at: l.at, cause: l.kind === 'team' ? 'team' : cause, hours: { legs: window, cardio: window } };
  });
  return [...lifted, ...ran];
}

export type Factors = Record<System, number>;
export const NO_FACTORS: Factors = { legs: 1, upper: 1, cardio: 1 };
/** Own speed of recovery. One session moves it by a few percent, so a single bad night decides nothing. */
export function learn(factor: number, x: { hours: number; window: Window; good: boolean; bad: boolean }) {
  const [from, to] = scale(x.window, factor);
  if (x.bad && x.hours < to * 1.2) return clamp(round(factor + 0.05, 2), 0.75, 1.35);
  if (x.good && x.hours < (from + to) / 2) return clamp(round(factor - 0.03, 2), 0.75, 1.35);
  return factor;
}

export interface Ready { system: System; from: number; to: number; cause: Cause; at: number }
/** The latest end of all windows of each system. */
export function readiness(events: LoadEvent[], factors: Factors, daily: PgDaily | null, pain: Partial<Record<System, Pain>> = {}): Ready[] {
  const poor = (v: number | null | undefined) => v !== null && v !== undefined && v <= 2;
  return (['legs', 'upper', 'cardio'] as const).flatMap((system) => {
    const own = events.filter((e) => e.hours[system]);
    if (!own.length) return [];
    // Bad sleep, low energy or soreness make the window longer. The size is our own choice
    const marks = [poor(daily?.sleep), poor(daily?.energy), system !== 'cardio' && poor(daily?.[system])].filter(Boolean).length + (pain[system] ? 1 : 0);
    const k = factors[system] * (1 + 0.1 * marks);
    const ends = own.map((e) => ({ system, cause: e.cause, at: e.at, from: e.at + e.hours[system]![0] * k * HOUR, to: e.at + e.hours[system]![1] * k * HOUR }));
    return [ends.reduce((a, b) => (b.to > a.to ? b : a))];
  });
}

const average = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
/** Morning pulse and its variability against the person's own month. Nothing is said before ten marks. */
export function heartFlags(daily: PgDaily[], today: string, ago: (day: string) => number): Flag[] {
  const flags: Flag[] = [];
  const split = (key: 'hrRest' | 'hrv') => {
    const all = daily.filter((d) => d[key] !== null && d.id <= today).map((d) => ({ age: ago(d.id), value: d[key]! }));
    const week = all.filter((x) => x.age < 7).map((x) => x.value);
    const month = all.filter((x) => x.age >= 7 && x.age < 42).map((x) => x.value);
    return week.length >= 3 && month.length >= 10 ? { week, month } : null;
  };
  const pulse = split('hrRest');
  if (pulse && average(pulse.week) >= average(pulse.month) + 5) flags.push('hrRest');
  const hrv = split('hrv');
  if (hrv) {
    const month = hrv.month.map(Math.log);
    const m = average(month);
    const sd = Math.sqrt(month.reduce((s, x) => s + (x - m) ** 2, 0) / (month.length - 1));
    // Half of the usual spread around the own mean, as in Plews 2013
    if (average(hrv.week.map(Math.log)) < m - 0.5 * sd) flags.push('hrv');
  }
  return flags;
}
export interface Signal { day: string; rpe: number; top: number; bad: boolean }
/** Each stream is judged by itself. The result is a list of names, not a score. */
export function fatigueFlags(daily: PgDaily[], signals: Signal[], today: string, ago: (day: string) => number): Flag[] {
  const flags: Flag[] = [];
  const marks = daily.filter((d) => d.id <= today && ago(d.id) < 6).map((d) => [d.sleep, d.energy, d.legs, d.upper].filter((x) => x !== null)).filter((x) => x.length >= 2).slice(-4);
  if (marks.filter((x) => average(x) <= 2.4).length >= 2) flags.push('wellness');
  const recent = signals.filter((x) => ago(x.day) >= 0 && ago(x.day) <= 14).slice(-4);
  if (recent.filter((x) => x.bad).length >= 2) flags.push('performance');
  if (recent.length >= 3 && recent.filter((x) => x.rpe >= x.top + 1).length >= 3) flags.push('effort');
  return [...flags, ...heartFlags(daily, today, ago)];
}
/** Weaker numbers together with one more sign, or any three signs. */
export const needsDeload = (flags: Flag[]) => (flags.includes('performance') && flags.length >= 2) || flags.length >= 3;
export const isTired = (flags: Flag[]) => flags.length > 0;
