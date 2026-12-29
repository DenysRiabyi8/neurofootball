import { daysBetween } from '@/aerobic/core/days';
import { type Anchor, aerobicAnchor, blend, clamp, raceSeconds, round, speedFor } from './models';
import type { Action, Activity, AerobicDose, AerobicEntry, AerobicTrack, AerobicType, Decision, Effort, Level, PgSettings, Reason } from './types';

type Hard = 'tempo' | 'vo2' | 'short' | 'pace';
type Step = [reps: number, work: number, rest: number];
/** Repetitions, work and rest in seconds. The dose grows in volume first, the speed stays (own ladder built on Wen 2019). */
const LADDER: Record<Exclude<Hard, 'pace'>, Step[]> = {
  tempo: [[2, 480, 120], [3, 480, 120], [2, 720, 150], [3, 600, 120], [3, 720, 150], [2, 1200, 180]],
  vo2: [[4, 120, 120], [5, 120, 120], [4, 180, 150], [5, 180, 150], [4, 240, 180], [5, 240, 180]],
  short: [[6, 60, 60], [8, 60, 60], [10, 60, 60], [12, 60, 60], [14, 60, 60], [16, 60, 60]],
};
export type Distance = 'middle' | 'five' | 'ten' | 'half' | 'marathon';
/** Metres of other sports that take about as long as a metre of running. Our own rough numbers. */
const AS_RUN: Record<Activity, number> = { run: 1, bike: 1 / 3, row: 1, swim: 4, other: 1 };
export function distanceOf(t: Pick<AerobicTrack, 'activity' | 'goal' | 'raceMetres'>): Distance | null {
  if (t.goal !== 'race' || !t.raceMetres) return null;
  const m = t.raceMetres * AS_RUN[t.activity];
  return m <= 2000 ? 'middle' : m <= 7000 ? 'five' : m <= 15_000 ? 'ten' : m <= 30_000 ? 'half' : 'marathon';
}
/**
 * What a distance changes. Shorter races ask for faster work, longer ones for more minutes and longer runs
 * (Haugen 2021, Doherty 2020, Fokkema 2020). The direction comes from the papers, every number here is our own.
 */
interface Race { cycle: Exclude<Hard, 'pace'>[]; /** Weight of the long session against an easy one. */ long: number; /** Growth of the week against the first one. */ grow: number; /** Limits of one session and of the week. */ room: number; rpe: [number, number]; pace: Step[] }
const RACE: Record<Distance, Race> = {
  middle: { cycle: ['vo2', 'short', 'tempo'], long: 1.3, grow: 1.3, room: 0.8, rpe: [7, 9], pace: [[4, 60, 150], [5, 60, 150], [6, 60, 150], [7, 60, 150], [8, 60, 150], [8, 60, 120]] },
  five: { cycle: ['vo2', 'tempo'], long: 1.5, grow: 1.4, room: 1, rpe: [7, 9], pace: [[3, 180, 120], [4, 180, 120], [5, 180, 120], [4, 240, 120], [5, 240, 120], [6, 240, 120]] },
  ten: { cycle: ['tempo', 'vo2', 'tempo'], long: 1.7, grow: 1.5, room: 1, rpe: [6, 8], pace: [[3, 300, 120], [4, 300, 120], [3, 480, 120], [4, 480, 120], [5, 480, 120], [4, 600, 120]] },
  half: { cycle: ['tempo', 'tempo', 'vo2'], long: 2, grow: 1.7, room: 1.15, rpe: [5, 7], pace: [[2, 600, 120], [3, 600, 120], [2, 900, 120], [3, 900, 120], [4, 900, 120], [3, 1200, 120]] },
  marathon: { cycle: ['tempo', 'tempo', 'tempo', 'vo2'], long: 2.2, grow: 1.9, room: 1.35, rpe: [4, 6], pace: [[2, 900, 120], [3, 900, 120], [2, 1200, 120], [3, 1200, 120], [3, 1500, 120], [3, 1800, 120]] },
};
/** Time of the race that the present result predicts. The wanted time is never used for training. */
export const raceNow = (t: AerobicTrack, anchor: Anchor | null | undefined) => (t.goal === 'race' && t.raceMetres && anchor && t.activity !== 'bike' && t.activity !== 'other' ? raceSeconds(anchor.value, t.raceMetres) : null);
/** The last part of the cycle has work at the pace of the race. */
export const inRacePhase = (week: number, weeks: number) => week >= Math.max(Math.ceil(weeks * 0.6), weeks - 10);
/** Longest dose that is offered. */
const TOP: Record<Level, number> = { new: 3, some: 4, trained: 5, high: 5 };
const START: Record<Level, number> = { new: 0, some: 1, trained: 2, high: 3 };
/** How long the target speed could be held. Tempo stands just below the critical speed, intervals above it. */
const HOLD_SEC: Record<Exclude<Hard, 'pace'>, [slow: number, fast: number]> = { tempo: [4800, 2700], vo2: [900, 600], short: [480, 300] };
const RPE: Record<AerobicType, [number, number]> = { easy: [2, 4], long: [3, 4], tempo: [5, 7], vo2: [7, 9], short: [7, 9], pace: [6, 8], check: [9, 10] };
/** Share of the critical speed or power for easy work. */
const EASY = [0.74, 0.84] as const;
/** Share of heart-rate reserve. Equal to the share of oxygen uptake reserve (Swain 1997). */
const HRR: Record<AerobicType, [number, number] | null> = { easy: [0.4, 0.65], long: [0.4, 0.65], tempo: [0.7, 0.85], vo2: null, short: null, pace: null, check: null };
/** Shares of the maximum when the resting rate is unknown. Fixed shares fit people unevenly (Meixner 2025). */
const HRMAX: Record<AerobicType, [number, number] | null> = { easy: [0.6, 0.77], long: [0.6, 0.77], tempo: [0.82, 0.9], vo2: null, short: null, pace: null, check: null };

/** Weekly growth of minutes. Our own cautious steps: no safe universal rate is known (Buist 2008, Nielsen 2014). */
const GROW: Record<Level, number> = { new: 0.08, some: 0.06, trained: 0.04, high: 0.03 };
const CEILING: Record<AerobicTrack['goal'], number> = { base: 1.6, race: 1.5, power: 1.25, maintain: 1 };
/** Minutes a week for one session a week. Keeps the growth finite in long plans. */
const SESSION_TOP: Record<Level, number> = { new: 50, some: 65, trained: 80, high: 100 };
/** One session over the longest of the last 30 days by more than 10% went with more injuries in 5200 runners (Frandsen 2025). */
export const SPIKE: Record<Activity, number> = { run: 1.1, bike: 1.2, row: 1.2, swim: 1.2, other: 1.2 };
/** One session does not grow past this many minutes, unless longer ones are already a habit. Our own limit. */
const LONG_TOP: Record<Level, number> = { new: 75, some: 105, trained: 135, high: 165 };
const DRIFT = 0.02 ** 2 / 30;

export interface AerobicState {
  anchor: Anchor | null;
  /** Shift of the easy pace after easy sessions that felt hard. */
  easy: number;
  level: Record<Hard, number>;
  clean: Record<Hard, number>;
  failed: Record<Hard, number>;
  /** Good and bad signs about the speed in a row. */
  signs: number;
  lastSpeed: string | null;
  lastUp: Partial<Record<Hard, string>>;
  /** Minutes planned for a usual week. */
  week: number;
  /** Weeks in a row with less than half of the plan done. */
  thin: number;
  recent: { day: string; minutes: number }[];
  light: number;
  n: number;
  last: string | null;
  retest: boolean;
  stopped: boolean;
}

const HARD = ['tempo', 'vo2', 'short', 'pace'] as const;
export const isHard = (t: AerobicType): t is Hard | 'check' => t !== 'easy' && t !== 'long';
const raceOf = (t: AerobicTrack) => {
  const d = distanceOf(t);
  return d && RACE[d];
};
const longShare = (t: AerobicTrack) => raceOf(t)?.long ?? 1.5;
export const weekCeiling = (t: AerobicTrack) => Math.max(t.weekMinutes, Math.min(t.weekMinutes * (raceOf(t)?.grow ?? CEILING[t.goal]), SESSION_TOP[t.level] * (raceOf(t)?.room ?? 1) * t.perWeek));

export function startAerobic(t: AerobicTrack): AerobicState {
  const all = (v: number) => ({ tempo: v, vo2: v, short: v, pace: v });
  return {
    anchor: aerobicAnchor(t.activity, t.efforts, t.mas, t.vo2max), easy: 1, level: all(START[t.level]), clean: all(0), failed: all(0), signs: 0, lastSpeed: null, lastUp: {},
    week: t.weekMinutes, thin: 0, recent: [], light: 0, n: 0, last: null, retest: false, stopped: false,
  };
}
export function newAerobicResult(state: AerobicState, t: AerobicTrack, effort: Effort, day: string): AerobicState {
  const found = aerobicAnchor(t.activity, [effort], null, null);
  if (!found) return state;
  const old = state.anchor;
  const value = old ? blend({ value: old.value, error: Math.max(old.error, 0.04), day }, found.value, found.error, day, 0, DRIFT) : found;
  return { ...state, anchor: { value: value.value, error: value.error, source: 'effort' }, signs: 0, lastSpeed: day, retest: false, stopped: false };
}

/** Another goal, level or distance. The pace, the week and the history stay, only the counts of clean sessions start again. */
export function editAerobic(state: AerobicState, was: AerobicTrack, now: AerobicTrack): AerobicState {
  if (was.goal === now.goal && was.level === now.level && was.raceMetres === now.raceMetres) return state;
  const zero = { tempo: 0, vo2: 0, short: 0, pace: 0 };
  const level = Object.fromEntries(HARD.map((type) => [type, Math.min(state.level[type], TOP[now.level])])) as AerobicState['level'];
  return { ...state, level: was.raceMetres === now.raceMetres ? level : { ...level, pace: Math.min(level.pace, START[now.level]) }, clean: { ...zero }, failed: { ...zero } };
}

/** Kinds of sessions for one week. Recreational athletes gained more from a pyramid, competitive ones from a polarized week (Rosenblat 2025). */
export function weekTypes(t: AerobicTrack, week: number, minutes: number, paced = false): AerobicType[] {
  const n = t.perWeek;
  // The first weeks of a beginner have no intervals
  const base = t.level === 'new' && (week < 3 || minutes < 60);
  let hard = t.goal === 'maintain' ? 1 : n <= 3 ? 1 : n === 4 ? (t.level === 'trained' || t.level === 'high' ? 2 : 1) : t.level === 'new' ? 1 : 2;
  // Hard days take under a half of the week with their warm-up, so a short week holds only one
  hard = Math.min(hard, Math.max(1, Math.floor(minutes / 90)));
  if (base) hard = 0;
  if (n === 1 && t.level === 'new') hard = week % 2 ? hard : 0;
  const polar = t.level === 'trained' || t.level === 'high';
  const cycle: Hard[] = t.goal === 'power' ? ['vo2', 'short'] : t.goal === 'maintain' ? ['vo2'] : raceOf(t) ? raceOf(t)!.cycle : polar ? ['vo2', 'tempo', 'vo2'] : ['tempo', 'vo2', 'tempo'];
  const list: AerobicType[] = Array.from({ length: hard }, (_, i) => cycle[(week * hard + i) % cycle.length]!);
  // One hard day of the week, or of two weeks when there is only one, goes at the pace of the race
  if (paced && (hard > 1 || (hard === 1 && week % 2 === 0))) list[0] = 'pace';
  if (n - hard >= 1 && n >= 3) list.push('long');
  while (list.length < n) list.push('easy');
  return list.slice(0, n);
}

export const heartZone = (type: AerobicType, p: Pick<PgSettings, 'hrRest' | 'hrMax' | 'hrThreshold'>): [number, number] | null => {
  // Steady hard work stays near the measured threshold
  if (type === 'tempo' && p.hrThreshold) return [round(p.hrThreshold * 0.95), p.hrThreshold];
  if (!p.hrMax) return null;
  if (p.hrRest) {
    const share = HRR[type];
    return share && [round(p.hrRest + (p.hrMax - p.hrRest) * share[0]), round(p.hrRest + (p.hrMax - p.hrRest) * share[1])];
  }
  const share = HRMAX[type];
  return share && [round(p.hrMax * share[0]), round(p.hrMax * share[1])];
};

export function targetFor(type: AerobicType, state: Pick<AerobicState, 'anchor' | 'easy'>): [number, number] | null {
  const a = state.anchor?.value;
  if (!a || type === 'check') return null;
  if (type === 'easy' || type === 'long') return [a * EASY[0] * state.easy, a * EASY[1] * state.easy];
  if (type === 'pace') return null;
  const [slow, fast] = HOLD_SEC[type];
  return [speedFor(a, slow), speedFor(a, fast)];
}
/** Whole session of intervals, minutes. */
const span = ([reps, work, rest]: Step) => (reps * work + (reps - 1) * rest) / 60;

/** Steps of one kind of intervals. Work at race pace never adds up to more than the race itself. */
function ladderOf(t: AerobicTrack, type: Hard, anchor: Anchor | null): Step[] {
  if (type !== 'pace') return LADDER[type];
  const race = raceOf(t);
  const seconds = raceNow(t, anchor);
  if (!race || !seconds) return LADDER.tempo;
  // Only repetitions of a very short race may add up to more, with long rest between them
  if (distanceOf(t) === 'middle') return race.pace.map(([reps, work, rest]): Step => [reps, seconds < 240 ? 40 : work, rest]);
  const fit = race.pace.filter(([reps, work]) => reps * work <= seconds);
  return race.pace.map((_, i) => fit[Math.min(i, fit.length - 1)] ?? race.pace[0]!);
}

export interface WeekPlace { types: AerobicType[]; index: number; /** Share of the usual week: recovery, taper or a break. */ share: number }
export function aerobicDose(t: AerobicTrack, before: AerobicState, p: Pick<PgSettings, 'hrRest' | 'hrMax' | 'hrThreshold' | 'sessionMinutes'>, day: string, place: WeekPlace, easier = false): AerobicDose {
  const state = rested(before, day);
  const light = easier || state.light > 0;
  const wanted = place.types[place.index] ?? 'easy';
  const type: AerobicType = light && isHard(wanted) && wanted !== 'check' ? 'easy' : wanted;
  const share = place.share * (light ? 0.6 : 1) * keptShare(state.last, day);
  const longest = Math.max(t.longest * (daysBetween(state.recent[0]?.day ?? day, day) > 30 ? 0.8 : 1), ...state.recent.filter((r) => daysBetween(r.day, day) <= 30).map((r) => r.minutes));
  const cap = p.sessionMinutes ?? Infinity;
  const limit = Math.min(longest * SPIKE[t.activity], Math.max(t.longest, Math.min(LONG_TOP.high, LONG_TOP[t.level] * (raceOf(t)?.room ?? 1)) * (t.activity === 'bike' ? 1.5 : 1)), cap);
  const race = raceNow(t, state.anchor);
  const atRace = race && speedFor(state.anchor!.value, race);
  const target: [number, number] | null = type === 'pace' && atRace ? [atRace * 0.985, atRace * 1.015] : targetFor(type, state);
  const rpe = (type === 'pace' && raceOf(t)?.rpe) || RPE[type];
  const hr = heartZone(type, p);
  const unit = t.activity === 'bike' ? null : 1;
  const round5 = (m: number) => Math.max(10, Math.round(m / 5) * 5);
  const middle = target && (target[0] + target[1]) / 2;

  const short = cap <= 30;
  if (type === 'check') return { type, minutes: Math.min(40, cap), warm: short ? 8 : 15, cool: short ? 5 : 10, work: null, target: null, metres: null, rpe, hr: null, light: false };
  if (isHard(type)) {
    const steps = ladderOf(t, type, state.anchor);
    const [warm, cool] = short ? [7, 5] : [12, 8];
    let level = clamp(state.level[type] - (place.share < 0.9 ? 1 : 0), 0, TOP[t.level]);
    // Warm-up and cool-down count in the limit of one session, the smallest dose is always possible
    while (level > 0 && warm + cool + span(steps[level]!) > Math.max(limit, Math.min(35, cap))) level--;
    let dose = steps[level]!;
    // Long repeats of a long race do not fit into a short day even once, so they become shorter
    if (warm + cool + span(dose) > cap) dose = [2, Math.floor(((cap - warm - cool) * 60 - dose[2]) / 120) * 60, dose[2]];
    const minutes = Math.round(warm + cool + span(dose));
    const easy = targetFor('easy', state);
    const metres = unit && middle && easy ? round(((dose[0] * dose[1]) / 3600) * middle * 1000 + ((minutes * 60 - dose[0] * dose[1]) / 3600) * easy[0] * 0.9 * 1000, -2) : null;
    return { type, minutes, warm, cool, work: { reps: dose[0], seconds: dose[1], rest: dose[2] }, target: target && [round(target[0], 2), round(target[1], 2)], metres, rpe, hr, light };
  }
  // What the week has left after the hard sessions goes to one longer and several short easy ones
  const hard = place.types.filter(isHard).reduce((sum, x) => sum + (x === 'check' ? 40 : 20 + span(ladderOf(t, x, state.anchor)[clamp(state.level[x], 0, TOP[t.level])]!)), 0);
  const calm = place.types.filter((x) => !isHard(x));
  const parts = calm.reduce((sum, x) => sum + (x === 'long' ? longShare(t) : 1), 0) || 1;
  const left = Math.max(state.week * share - hard * Math.min(1, share), parts * 15);
  const minutes = round5(Math.min((left / parts) * (type === 'long' ? longShare(t) : 1), Math.max(limit, 15)));
  return { type, minutes: Math.min(minutes, Math.max(10, Math.floor(limit))), warm: 0, cool: 0, work: null, target: target && [round(target[0], 2), round(target[1], 2)], metres: unit && middle ? round((minutes / 60) * middle * 1000, -2) : null, rpe, hr, light };
}
/** Endurance falls within weeks (Mujika 2000). The steps are our own. */
export const keptShare = (last: string | null, day: string) => {
  const gap = last ? daysBetween(last, day) : 0;
  return gap <= 10 ? 1 : clamp(1 - 0.1 * Math.ceil((gap - 10) / 7), 0.5, 1);
};

/** Speed and interval dose after a break. The steps are our own and stay careful. */
export const keptSpeed = (last: string | null, day: string) => {
  const gap = last ? daysBetween(last, day) : 0;
  return gap <= 14 ? 1 : Math.max(0.9, 1 - 0.01 * Math.ceil((gap - 14) / 7));
};
const levelsLost = (last: string | null, day: string) => (last ? Math.max(0, Math.ceil((daysBetween(last, day) - 10) / 14)) : 0);
/** The state on the first day after a break: slower, with a shorter interval dose. */
export function rested(state: AerobicState, day: string): AerobicState {
  const lost = levelsLost(state.last, day);
  const kept = keptSpeed(state.last, day);
  if (!lost && kept === 1) return state;
  const level = Object.fromEntries(HARD.map((type) => [type, Math.max(0, state.level[type] - lost)])) as AerobicState['level'];
  return { ...state, level, anchor: state.anchor && { ...state.anchor, value: state.anchor.value * kept } };
}

export interface AerobicGate { tired: boolean; symptoms: boolean; day: string; rpe: number }
export function afterAerobic(t: AerobicTrack, was: AerobicState, dose: AerobicDose, log: Omit<AerobicEntry, 'decision' | 'planned' | 'trackId'>, gate: AerobicGate): { state: AerobicState; decision: Decision } {
  const state = rested(was, gate.day);
  const next: AerobicState = {
    ...state, level: { ...state.level }, clean: { ...state.clean }, failed: { ...state.failed }, lastUp: { ...state.lastUp }, n: state.n + 1, last: gate.day, light: Math.max(0, state.light - 1),
    recent: [...state.recent, { day: gate.day, minutes: log.minutes }].filter((r) => daysBetween(r.day, gate.day) <= 30),
  };
  const result = (action: Action, reasons: Reason[], what: Decision['what'] = 'none', from: number | null = null, to: number | null = null) => ({ state: next, decision: { action, reasons, what, from, to } });
  if (gate.symptoms) return result('pause', ['symptoms']);
  if (log.pain === 2) {
    next.stopped = true;
    return result('pause', ['painStrong']);
  }
  const { type } = dose;
  if (type === 'check') return result('keep', ['newResult']);
  if (!isHard(type)) {
    // An easy session that is not easy means the easy pace is too fast
    const hot = dose.hr !== null && log.hrAvg !== undefined && log.hrAvg > dose.hr[1] + 5;
    if (gate.rpe >= dose.rpe[1] + 2 || hot) {
      const from = state.easy;
      next.easy = Math.max(0.85, round(state.easy - 0.03, 2));
      return result(next.easy < from ? 'down' : 'keep', [hot ? 'hrHigh' : 'tooHard'], 'speed', from, next.easy);
    }
    if (gate.rpe <= dose.rpe[0] && state.easy < 1) next.easy = Math.min(1, round(state.easy + 0.01, 2));
    return result('keep', [log.done < 0.8 ? 'incomplete' : dose.light ? 'light' : 'onTarget']);
  }

  const before = state.level[type];
  const speed = t.activity === 'bike' ? log.watts : log.workSpeed;
  const slow = dose.target !== null && speed !== undefined && speed < dose.target[0] * 0.98;
  if (log.done < 0.8 || gate.rpe >= 10 || (slow && gate.rpe >= dose.rpe[1])) {
    next.clean[type] = 0;
    next.failed[type] += 1;
    next.signs = Math.min(0, state.signs) - 1;
    if (log.done < 0.5 || next.failed[type] >= 2) {
      next.failed[type] = 0;
      next.level[type] = Math.max(0, before - 1);
      // The dose is already the smallest, so the speed is wrong
      if (next.signs <= -2 && next.anchor && (before === 0 || slow)) {
        next.anchor = { ...next.anchor, value: next.anchor.value * 0.98 };
        next.signs = 0;
        return result('down', ['tooHard'], 'speed', 1, 0.98);
      }
      return result('down', [log.done < 0.8 ? 'incomplete' : 'tooHard'], 'level', before, next.level[type]);
    }
    return result('keep', [log.done < 0.8 ? 'incomplete' : 'tooHard']);
  }
  next.failed[type] = 0;
  if (log.pain === 1) {
    next.clean[type] = 0;
    return result('keep', ['pain']);
  }
  if (log.done < 1 || gate.rpe > dose.rpe[1]) {
    next.clean[type] = 0;
    return result('keep', [log.done < 1 ? 'incomplete' : 'harder']);
  }
  next.clean[type] += 1;
  if (gate.tired) return result('keep', ['tired']);
  if (t.goal === 'maintain') return result('keep', ['maintain']);
  const spare = gate.rpe < dose.rpe[0];
  next.signs = spare ? Math.max(0, state.signs) + 1 : Math.min(state.signs, 0) + (state.signs < 0 ? 1 : 0);
  // Speed changes only when two sessions in a row were too easy and at most once in two weeks
  if (next.signs >= 2 && next.anchor && (!state.lastSpeed || daysBetween(state.lastSpeed, gate.day) >= 14)) {
    next.anchor = { ...next.anchor, value: next.anchor.value * 1.01 };
    next.signs = 0;
    next.lastSpeed = gate.day;
    return result('up', ['easier'], 'speed', 1, 1.01);
  }
  if (next.clean[type] < 2 && !spare) return result('keep', ['firstClean']);
  if (before >= TOP[t.level]) return result('keep', ['topDose']);
  if (state.lastUp[type] && daysBetween(state.lastUp[type]!, gate.day) < 7) return result('keep', ['recent']);
  next.level[type] = before + 1;
  next.clean[type] = 0;
  next.lastUp[type] = gate.day;
  return result('up', [spare ? 'easier' : 'twoClean', 'volumeFirst'], 'level', before, next.level[type]);
}

/** Closes a week: minutes grow only when the week was done and the body kept up. */
export function closeWeek(t: AerobicTrack, state: AerobicState, planned: number, done: number, tired: boolean): AerobicState {
  if (planned <= 0) return state;
  const share = done / planned;
  // Missed days are not weakness: the week waits. Only the second thin week in a row makes it shorter, down to half of the first volume
  if (share < 0.5 && !state.thin) return { ...state, thin: 1 };
  if (share < 0.5) return { ...state, thin: state.thin + 1, week: Math.max(Math.min(state.week, Math.max(state.week * 0.85, t.weekMinutes * 0.5)), 20) };
  if (share < 0.8 || tired) return { ...state, thin: 0 };
  // A week that was cut short by the clock or a match is not a reason to plan far more than was done
  return { ...state, thin: 0, week: Math.max(state.week, Math.min(state.week * (1 + GROW[t.level]), weekCeiling(t), planned * 1.25)) };
}
