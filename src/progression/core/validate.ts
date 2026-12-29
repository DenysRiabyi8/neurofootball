import { SYMPTOMS } from '@/aerobic/core/types';
import { isExerciseId } from '@/strength/core/exercises';
import { ANCHOR_SEC } from './models';
import { ACTIVITIES, type Activity, CYCLES, type Effort, LEVELS, MUSCLES, RUN_TYPES } from './types';

/** Limits of the input. Values outside are typing mistakes or cannot be used by the formulas. */
export const LIMITS = {
  load: [0, 500], reps: [1, 30], sets: [1, 12], rir: [0, 5], max: [1, 600], bodyMass: [30, 250], weekMinutes: [0, 1500], longest: [0, 420],
  hrRest: [30, 100], hrMax: [120, 230], hrThreshold: [90, 220], mas: [6, 28], vo2max: [20, 95], watts: [30, 700], seconds: [60, 6 * 3600], hrv: [5, 250], minutes: [1, 600], velocity: [0.05, 3],
} as const satisfies Record<string, readonly [number, number]>;
export type Field = keyof typeof LIMITS;
export const within = (field: Field, x: number | null | undefined): x is number => typeof x === 'number' && Number.isFinite(x) && x >= LIMITS[field][0] && x <= LIMITS[field][1];

/** Fastest believable average speed, km/h. A little above the best runners, rowers and swimmers in short distances. */
const TOP_SPEED: Record<Activity, number> = { run: 30, bike: 65, row: 24, swim: 8, other: 60 };
const LOW_SPEED: Record<Activity, number> = { run: 4, bike: 8, row: 4, swim: 1, other: 1 };
export type InputProblem = 'required' | 'range' | 'speed' | 'reps' | 'order' | 'heart' | 'max' | 'duration' | 'days';

/** Speed of one effort in km/h. */
export const effortSpeed = (e: Effort) => ((e.metres ?? 0) / e.seconds) * 3.6;
export function checkEffort(activity: Activity, e: Effort): InputProblem | null {
  if (!within('seconds', e.seconds)) return 'duration';
  if (activity === 'bike') return within('watts', e.watts) ? null : 'range';
  if (!e.metres) return 'required';
  const speed = effortSpeed(e);
  // The best speed falls with time, so an hour at the speed of a sprint is not possible either
  const top = TOP_SPEED[activity] * Math.min(1, (e.seconds / 60) ** -0.07);
  return speed < LOW_SPEED[activity] || speed > top ? 'speed' : null;
}
/** Contradicting results: a longer effort cannot be faster than a shorter one. */
export function checkEfforts(activity: Activity, efforts: Effort[]): InputProblem | null {
  for (const e of efforts) {
    const problem = checkEffort(activity, e);
    if (problem) return problem;
  }
  const sorted = [...efforts].sort((a, b) => a.seconds - b.seconds);
  const rate = (e: Effort) => (activity === 'bike' ? e.watts! : effortSpeed(e));
  return sorted.some((e, i) => i > 0 && (rate(e) > rate(sorted[i - 1]!) || e.seconds === sorted[i - 1]!.seconds)) ? 'order' : null;
}
export function checkStrength(r: { load: number; reps: number; rir: number | null; max: number | null }, belt: boolean): InputProblem | null {
  if (!within('load', r.load) || (!belt && r.load <= 0) || (r.max !== null && !within('max', r.max) && !(belt && r.max === 0))) return 'range';
  if (!within('reps', r.reps)) return 'reps';
  // A tested maximum cannot be lower than the weight that was lifted
  return r.max !== null && r.max < r.load ? 'max' : null;
}
export function checkHeart(h: { hrRest: number | null; hrMax: number | null; hrThreshold: number | null }): InputProblem | null {
  if ((['hrRest', 'hrMax', 'hrThreshold'] as const).some((k) => h[k] !== null && !within(k, h[k]))) return 'range';
  const order = [h.hrRest, h.hrThreshold, h.hrMax].filter((x) => x !== null);
  return order.some((x, i) => i > 0 && x <= order[i - 1]!) || (h.hrRest !== null && h.hrMax !== null && h.hrMax - h.hrRest < 40) ? 'heart' : null;
}
/** The longest training cannot be longer than the whole week. */
export const checkVolume = (weekMinutes: number, longest: number): InputProblem | null => (!within('weekMinutes', weekMinutes) || !within('longest', longest) ? 'range' : longest > weekMinutes ? 'order' : null);
/** Far from the anchor time the forecast is less exact, and the person is told about it. */
export const farEffort = (e: Effort) => Math.abs(Math.log(e.seconds / ANCHOR_SEC)) > Math.log(8);

/** "24:30", "1:32:05" or whole minutes as seconds. */
export function parseTime(text: string): number | null {
  const parts = text.trim().replace(/[.,]/g, ':').split(':');
  if (!parts.length || parts.length > 3 || parts.some((p) => !/^\d{1,3}$/.test(p))) return null;
  const n = parts.map(Number);
  if (n.slice(1).some((x) => x > 59)) return null;
  return n.length === 1 ? n[0]! * 60 : n.length === 2 ? n[0]! * 60 + n[1]! : n[0]! * 3600 + n[1]! * 60 + n[2]!;
}
/** Both decimal marks are accepted. */
export function parseNumber(text: string): number | null {
  const s = text.trim().replace(',', '.');
  return /^\d{1,5}(\.\d{1,2})?$/.test(s) ? Number(s) : null;
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);
export const isDay = (x: unknown) => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x);
const oneOf = (x: unknown, xs: readonly unknown[]) => xs.includes(x);
const numOrNull = (x: unknown) => x === null || isNum(x);
const optional = (x: unknown) => x === undefined || isNum(x);
/** Fields added later: older rows do not have them. */
const maybe = (x: unknown) => x === undefined || x === null || (isNum(x) && x > 0);
const pair = (x: unknown) => Array.isArray(x) && x.length === 2 && x.every(isNum);
const KINDS = ['strength', 'aerobic'];
const isEffort = (e: unknown) => isObject(e) && isNum(e.seconds) && e.seconds > 0 && optional(e.metres) && optional(e.watts) && (isNum(e.metres) || isNum(e.watts));
const isResult = (r: unknown) => isObject(r) && isNum(r.load) && r.load >= 0 && isNum(r.reps) && r.reps >= 0 && numOrNull(r.rir);

/** Rows from a backup file. A file edited by hand must not break the calculations. */
export const validPgSettings = (s: unknown) =>
  isObject(s) && isDay(s.start) && oneOf(s.weeks, CYCLES) && Array.isArray(s.days) && s.days.every((d) => oneOf(d, [0, 1, 2, 3, 4, 5, 6])) && typeof s.double === 'boolean' && oneOf(s.priority, ['strength', 'both', 'aerobic']) &&
  (s.bodyMass === null || (isNum(s.bodyMass) && s.bodyMass > 0)) && typeof s.youth === 'boolean' && numOrNull(s.hrRest) && numOrNull(s.hrMax) && numOrNull(s.hrThreshold) && maybe(s.sessionMinutes);
export function validPgTrack(t: unknown) {
  if (!isObject(t) || !isNum(t.createdAt) || !oneOf(t.level, LEVELS) || !maybe(t.target)) return false;
  if (t.kind === 'strength') {
    return (t.exerciseId === null || isExerciseId(t.exerciseId)) && typeof t.name === 'string' && oneOf(t.region, ['legs', 'upper']) && (t.muscle === undefined || oneOf(t.muscle, MUSCLES)) && oneOf(t.load, ['bar', 'hand', 'belt']) && oneOf(t.goal, ['strength', 'muscle', 'power', 'maintain']) &&
      oneOf(t.perWeek, [1, 2, 3]) && isNum(t.step) && t.step > 0 && isResult(t.result) && isNum((t.result as Record<string, unknown>).sets) && numOrNull(t.max);
  }
  return t.kind === 'aerobic' && oneOf(t.activity, ACTIVITIES) && oneOf(t.goal, ['base', 'power', 'race', 'maintain']) && oneOf(t.perWeek, [1, 2, 3, 4, 5, 6]) && Array.isArray(t.efforts) && t.efforts.every(isEffort) &&
    numOrNull(t.mas) && numOrNull(t.vo2max) && isNum(t.weekMinutes) && isNum(t.longest) && numOrNull(t.raceMetres);
}
const isDecision = (d: unknown) => isObject(d) && typeof d.action === 'string' && Array.isArray(d.reasons) && typeof d.what === 'string' && numOrNull(d.from) && numOrNull(d.to);
const isLift = (d: unknown) => isObject(d) && oneOf(d.variant, ['base', 'heavy', 'medium', 'volume', 'fast']) && [d.load, d.sets, d.reps, d.rir, d.pct, d.rest, d.volume].every(isNum) && pair(d.range) && typeof d.light === 'boolean';
const isRun = (d: unknown) =>
  isObject(d) && oneOf(d.type, RUN_TYPES) && [d.minutes, d.warm, d.cool].every(isNum) && (d.work === null || (isObject(d.work) && [d.work.reps, d.work.seconds, d.work.rest].every(isNum))) &&
  (d.target === null || pair(d.target)) && numOrNull(d.metres) && pair(d.rpe) && (d.hr === null || pair(d.hr)) && typeof d.light === 'boolean';
export const validPgLog = (l: unknown) =>
  isObject(l) && oneOf(l.kind, KINDS) && isNum(l.at) && isDay(l.day) && isNum(l.rpe) && isNum(l.minutes) && numOrNull(l.fatigue) && Array.isArray(l.symptoms) && l.symptoms.every((s) => oneOf(s, SYMPTOMS)) && Array.isArray(l.strength) &&
  l.strength.every((e) => isObject(e) && typeof e.trackId === 'string' && isLift(e.planned) && Array.isArray(e.sets) && e.sets.every(isResult) && oneOf(e.pain, [0, 1, 2]) && optional(e.velocity) && isDecision(e.decision)) &&
  (l.aerobic === null || (isObject(l.aerobic) && typeof l.aerobic.trackId === 'string' && isRun(l.aerobic.planned) && isNum(l.aerobic.minutes) && isNum(l.aerobic.done) && oneOf(l.aerobic.pain, [0, 1, 2]) && [l.aerobic.metres, l.aerobic.watts, l.aerobic.workSpeed, l.aerobic.hrAvg].every(optional) && isDecision(l.aerobic.decision)));
export const validPgDaily = (d: unknown) => isObject(d) && isDay(d.id) && [d.sleep, d.energy, d.legs, d.upper].every((x) => x === null || oneOf(x, [1, 2, 3, 4, 5])) && numOrNull(d.hrRest) && (d.hrv === null || (isNum(d.hrv) && d.hrv > 0));
export function validPgChange(c: unknown) {
  if (!isObject(c) || !isNum(c.at) || !isDay(c.day)) return false;
  switch (c.type) {
    case 'strengthResult': return typeof c.trackId === 'string' && isResult(c.result);
    case 'aerobicResult': return typeof c.trackId === 'string' && isEffort(c.effort);
    case 'edit': return typeof c.trackId === 'string' && validPgTrack(c.was);
    case 'manual': return typeof c.trackId === 'string' && [c.load, c.sets, c.reps, c.minutes].every(optional);
    case 'move': return isDay(c.from) && isDay(c.to) && oneOf(c.kind, KINDS);
    case 'missed': return oneOf(c.kind, KINDS);
    default: return false;
  }
}
