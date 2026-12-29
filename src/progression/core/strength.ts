import { daysBetween } from '@/aerobic/core/days';
import { EXERCISES } from '@/strength/core/exercises';
import { roundLoad } from '@/strength/core/formulas';
import { blend, clamp, type Estimate, maxFrom, observationError, repsWith, round, shareAt, trend } from './models';
import type { Decision, Level, Muscle, PgSettings, Reason, SetLog, StrengthDose, StrengthEntry, StrengthGoal, StrengthTrack, StrengthVariant, Track } from './types';

interface Scheme { variant: StrengthVariant; sets: number; range: [number, number]; rir: number; rest: number; /** Fixed share of the maximum for fast work. */ share?: number }
const s = (variant: StrengthVariant, sets: number, from: number, to: number, rir: number, rest: number, share?: number): Scheme => ({ variant, sets, range: [from, to], rir, rest, ...(share && { share }) });

/** Sessions of one lift go round this list. Changing loads within a week helps trained people, not beginners (Moesgaard 2022). */
const SCHEMES: Record<StrengthGoal, Record<Level, Scheme[]>> = {
  strength: {
    new: [s('base', 3, 6, 10, 3, 150)],
    some: [s('volume', 3, 6, 8, 2, 150), s('heavy', 3, 4, 5, 2, 180)],
    trained: [s('heavy', 4, 3, 4, 2, 210), s('volume', 3, 6, 8, 2, 150), s('medium', 4, 4, 6, 2, 180)],
    high: [s('heavy', 5, 2, 4, 2, 240), s('volume', 4, 6, 8, 2, 180), s('medium', 4, 4, 6, 2, 180)],
  },
  muscle: {
    new: [s('base', 3, 8, 12, 3, 120)],
    some: [s('base', 3, 8, 12, 2, 120), s('volume', 3, 6, 10, 2, 150)],
    trained: [s('base', 4, 8, 12, 1, 120), s('volume', 4, 6, 10, 1, 150)],
    high: [s('base', 4, 8, 12, 1, 120), s('volume', 4, 6, 10, 1, 150)],
  },
  power: {
    new: [s('base', 3, 6, 10, 3, 150)],
    some: [s('fast', 4, 3, 3, 5, 180, 0.5), s('heavy', 3, 3, 5, 3, 180)],
    trained: [s('fast', 5, 3, 3, 5, 180, 0.5), s('heavy', 4, 3, 5, 3, 210)],
    high: [s('fast', 6, 3, 3, 5, 180, 0.5), s('heavy', 4, 2, 4, 3, 240)],
  },
  maintain: {
    new: [s('base', 2, 6, 8, 3, 150)], some: [s('medium', 2, 4, 6, 2, 180)], trained: [s('medium', 2, 4, 6, 2, 180)], high: [s('medium', 3, 3, 5, 2, 180)],
  },
};
/** Hard sets of one muscle group a week. Gains keep growing slower and slower, so more is not planned (Pelland 2026). */
export const WEEK_SETS: Record<Level, number> = { new: 9, some: 12, trained: 14, high: 16 };
const GROUP: Partial<Record<string, Muscle>> = { squat: 'front', single: 'front', hinge: 'rear', thrust: 'rear', ham: 'rear', calf: 'calf', push: 'push', pull: 'pull' };
export const muscleOf = (t: StrengthTrack): Muscle | null => (t.exerciseId ? GROUP[EXERCISES[t.exerciseId].slots[0] ?? ''] : t.muscle) ?? null;
/** Lifts that load the same muscles, the lift itself included. */
export const partners = (t: StrengthTrack, tracks: Track[]) => {
  const own = muscleOf(t);
  return tracks.filter((y): y is StrengthTrack => y.kind === 'strength' && (y.id === t.id || (own !== null && muscleOf(y) === own)));
};
/** Sets of one session when several lifts share the weekly limit of a muscle group. Null: the lift has the limit for itself. */
export function shareOf(t: StrengthTrack, tracks: Track[]): number | null {
  const same = partners(t, tracks);
  return same.length < 2 ? null : Math.max(1, Math.floor(WEEK_SETS[t.level] / same.reduce((sum, y) => sum + y.perWeek, 0)));
}
/** One raise never exceeds this share. ACSM 2009 gives 2 to 10%. */
export const JUMP = 0.05;
/** Without a recent session the capacity is not trusted: 5% less for every two weeks after the third (as in the strength section). */
const BREAK_FREE = 21;
const DRIFT = 0.03 ** 2 / 30;

interface Slot { load: number; reps: number; clean: number; missed: number; /** Repetitions to failure seen last time over the number the maximum predicts. */ bias: number }
export interface StrengthState {
  max: Estimate;
  slots: Partial<Record<StrengthVariant, Slot>>;
  /** Sets added or removed from the scheme. */
  extra: number;
  /** Lighter sessions left. */
  light: number;
  /** Sessions done. Chooses the scheme. */
  n: number;
  last: string | null;
  /** Session number of the last change of volume, so that a new dose gets time to work. */
  changed: number;
  seen: { day: string; variant: StrengthVariant; value: number }[];
  velocity: { load: number; value: number }[];
  retest: boolean;
  /** Strong pain: no load is offered until the person enters a new result. */
  stopped: boolean;
}

const body = (t: StrengthTrack, mass: number | null) => (t.load === 'belt' ? mass ?? 75 : 0);
const reserve = (scheme: Scheme, youth: boolean) => (youth ? Math.max(3, scheme.rir) : scheme.rir);
const schemesOf = (t: StrengthTrack) => SCHEMES[t.goal][t.level];
export const schemeAt = (t: StrengthTrack, n: number) => {
  const list = schemesOf(t);
  return list[n % list.length]!;
};

export function startStrength(t: StrengthTrack, p: Pick<PgSettings, 'bodyMass'>, day: string): StrengthState {
  const extra = body(t, p.bodyMass);
  const { load, reps, rir } = t.result;
  const max = t.max
    ? { value: t.max + extra, error: 0.042, day }
    : { value: maxFrom(load + extra, reps + (rir ?? 0)), error: Math.max(0.06, observationError(reps + (rir ?? 0), rir)), day };
  return { max, slots: {}, extra: 0, light: 0, n: 0, last: null, changed: 0, seen: [], velocity: [], retest: false, stopped: false };
}

export function newStrengthResult(state: StrengthState, t: StrengthTrack, p: Pick<PgSettings, 'bodyMass'>, r: SetLog, day: string): StrengthState {
  const total = r.reps + (r.rir ?? 0);
  const max = blend({ ...state.max, error: Math.max(state.max.error, 0.08) }, maxFrom(r.load + body(t, p.bodyMass), total), observationError(total, r.rir), day, 0, DRIFT);
  return { ...state, max, slots: {}, retest: false, stopped: false, changed: state.n, seen: [] };
}

/** Another goal or level. The strength that was found stays, the kinds of sessions start again from it. */
export function editStrength(state: StrengthState, was: StrengthTrack, now: StrengthTrack): StrengthState {
  if (was.goal === now.goal && was.level === now.level) return state;
  return { ...state, slots: {}, extra: 0, changed: state.n, seen: [], retest: false };
}

/** The heaviest weight that still leaves the planned reserve at the lower end of the range. */
function firstLoad(max: number, own: number, scheme: Scheme, rir: number, step: number): Slot {
  const at = (load: number) => repsWith(max, load + own) - rir;
  const [from, to] = scheme.range;
  // The first weight is found for the middle of the range: a careful start
  const middle = Math.ceil((from + to) / 2);
  const load = scheme.share ? roundLoad(Math.max(0, max * scheme.share - own), step) : roundLoad(Math.max(0, max * shareAt(middle + rir) - own), step);
  return { load, reps: scheme.share ? from : clamp(Math.floor(at(load) + 1e-6), 1, to), clean: 0, missed: 0, bias: 1 };
}
/** Share of the maximum kept after a break. */
export const keptAfter = (last: string | null, day: string) => {
  const gap = last ? daysBetween(last, day) : 0;
  return gap <= BREAK_FREE ? 1 : Math.max(0.8, 1 - 0.05 * Math.ceil((gap - BREAK_FREE) / 14));
};

export function strengthDose(t: StrengthTrack, state: StrengthState, p: Pick<PgSettings, 'bodyMass' | 'youth'>, day: string, easy = false, room: number | null = null): StrengthDose {
  const scheme = schemeAt(t, state.n);
  const own = body(t, p.bodyMass);
  const rir = reserve(scheme, p.youth);
  const kept = keptAfter(state.last, day);
  const slot = state.slots[scheme.variant] ?? firstLoad(state.max.value, own, scheme, rir, t.step);
  const light = easy || state.light > 0;
  const share = (light ? 0.9 : 1) * kept;
  const load = share < 1 ? roundLoad(Math.max(0, (slot.load + own) * share - own), t.step) : slot.load;
  const full = clamp(scheme.sets + state.extra, 1, room ?? Math.max(scheme.sets, Math.floor(WEEK_SETS[t.level] / t.perWeek)));
  const sets = light ? Math.max(1, Math.round(full / 2)) : kept < 1 ? Math.max(1, full - 1) : full;
  const reps = light && !scheme.share ? Math.min(slot.reps, scheme.range[0]) : slot.reps;
  return { variant: scheme.variant, load, sets, reps, range: scheme.range, rir: light ? rir + 2 : rir, pct: round((load + own) / state.max.value, 2), rest: scheme.rest, volume: round(load * sets * reps), light };
}

/** Minutes of one strength training: warm-up, lighter sets, work, rest and changing the equipment. Our own estimate. */
export const strengthMinutes = (doses: Pick<StrengthDose, 'sets' | 'reps' | 'rest'>[]) => Math.round(5 + doses.reduce((sum, d) => sum + 4 + (d.sets * d.reps * 4 + (d.sets - 1) * d.rest) / 60, 0));
/** Removes sets, one by one from the longest exercise, until the training fits. The rest between sets stays: heavy work needs it. */
export function fitTime(doses: StrengthDose[], minutes: number | null | undefined): StrengthDose[] {
  const list = [...doses];
  while (minutes && strengthMinutes(list) > minutes) {
    const most = Math.max(...list.map((d) => d.sets));
    if (most < 2) break;
    const at = list.map((d) => d.sets).lastIndexOf(most);
    const d = list[at]!;
    list[at] = { ...d, sets: most - 1, volume: round(d.load * (most - 1) * d.reps), tight: true };
  }
  return list;
}

/** Repetitions to failure expected with a weight, corrected by what this kind of session showed last time. */
const expected = (state: StrengthState, load: number, own: number, bias: number) => repsWith(state.max.value * bias, load + own);

export interface StrengthGate { tired: boolean; symptoms: boolean; day: string; /** Sets of one session allowed by `shareOf`. */ room?: number | null }
/** One finished exercise: the new state and the reason for it. */
export function afterStrength(t: StrengthTrack, state: StrengthState, dose: StrengthDose, log: Pick<StrengthEntry, 'sets' | 'pain' | 'velocity'>, p: Pick<PgSettings, 'bodyMass' | 'youth'>, gate: StrengthGate): { state: StrengthState; decision: Decision } {
  const scheme = schemesOf(t).find((x) => x.variant === dose.variant) ?? schemeAt(t, state.n);
  const own = body(t, p.bodyMass);
  const sets = log.sets.filter((x) => x.reps > 0);
  const gap = state.last ? Math.max(0, daysBetween(state.last, gate.day)) : 0;
  const next: StrengthState = { ...state, slots: { ...state.slots }, n: state.n + 1, last: gate.day, light: Math.max(0, state.light - 1) };
  // After a break the other kinds of sessions also start lower
  const kept = keptAfter(state.last, gate.day);
  if (kept < 1) for (const [variant, x] of Object.entries(state.slots)) if (variant !== dose.variant) next.slots[variant as StrengthVariant] = { ...x, load: roundLoad(Math.max(0, (x.load + own) * kept - own), t.step), clean: 0, missed: 0 };
  const old = state.slots[dose.variant] ?? { load: dose.load, reps: dose.reps, clean: 0, missed: 0, bias: 1 };
  // Own weight instead of the planned one becomes the point to go on from
  const used = sets.length ? Math.max(...sets.map((x) => x.load)) : dose.load;
  const result = (action: Decision['action'], reasons: Reason[], what: Decision['what'] = 'none', from: number | null = null, to: number | null = null) => ({ state: next, decision: { action, reasons, what, from, to } });

  if (gate.symptoms) return result('pause', ['symptoms']);
  if (log.pain === 2) {
    next.stopped = true;
    return result('pause', ['painStrong']);
  }
  if (!sets.length) return result('keep', ['incomplete']);

  // The best set says most about capacity: later sets are done tired
  const seen = sets.map((x) => ({ total: x.reps + (x.rir ?? 0), rir: x.rir, value: maxFrom(x.load + own, x.reps + (x.rir ?? 0)) })).sort((a, b) => b.value - a.value)[0]!;
  const fast = !!scheme.share;
  if (!fast && !dose.light) {
    // Without a reserve the set shows only a lower limit
    const known = seen.rir !== null || seen.value > state.max.value;
    if (known) {
      const max = blend(state.max, seen.value, observationError(seen.total, seen.rir), gate.day, gap, DRIFT);
      next.max = { ...max, value: clamp(max.value, state.max.value * (1 - JUMP), state.max.value * (1 + JUMP)) };
      next.seen = [...state.seen, { day: gate.day, variant: dose.variant, value: round(seen.value, 1) }].slice(-24);
    }
  }
  if (log.velocity) next.velocity = [...state.velocity, { load: used, value: log.velocity }].slice(-24);
  if (fast) {
    const slot = firstLoad(next.max.value, own, scheme, scheme.rir, t.step);
    next.slots[dose.variant] = { ...old, load: log.pain ? Math.min(old.load, slot.load) : clamp(slot.load, 0, Math.max(old.load + t.step, old.load * (1 + JUMP))) };
    return result('keep', log.pain ? ['pain'] : ['onTarget']);
  }
  if (dose.light) return result('keep', ['light']);

  const rir = dose.rir;
  const lowest = Math.min(...sets.map((x) => x.rir ?? rir));
  // With a heavier weight than planned fewer repetitions are the same work
  const goal = used > dose.load ? clamp(Math.round(repsWith(maxFrom(dose.load + own, dose.reps + rir), used + own) - rir), 1, dose.reps) : dose.reps;
  const planned = dose.sets * goal;
  const done = sets.reduce((sum, x) => sum + Math.min(x.reps, goal), 0);
  const slot: Slot = { ...old, load: used, reps: used === dose.load ? dose.reps : Math.min(dose.range[1], Math.max(...sets.map((x) => x.reps))) };
  slot.bias = clamp(seen.value / next.max.value, 0.9, 1.1);
  next.slots[dose.variant] = slot;

  const lower = (share: number) => {
    const to = Math.max(0, Math.min(roundLoad((used + own) * share - own, t.step), used - t.step));
    slot.load = round(to, 2);
    slot.clean = 0;
    slot.missed = 0;
    return to;
  };
  // Fewer sets, but each one is complete: there was no time, not no strength
  if (sets.length < dose.sets && sets.every((x) => x.reps >= goal) && lowest >= rir - 1) {
    slot.clean = 0;
    return review(result('keep', ['incomplete']));
  }
  if (done < planned) {
    slot.clean = 0;
    slot.missed += 1;
    // Weight goes down after many missed repetitions or after two sessions in a row
    if (done < planned * 0.8 || slot.missed >= 2) {
      const many = done < planned * 0.8;
      const from = used;
      const to = lower(many ? 0.92 : 0.95);
      return review(result('down', [many ? 'missedMany' : 'missedTwice'], 'load', from, to));
    }
    return review(result('keep', ['missed']));
  }
  slot.missed = 0;
  if (log.pain === 1) {
    slot.clean = 0;
    return review(result('keep', ['pain']));
  }
  if (lowest < rir - 1) {
    slot.clean = 0;
    return review(result('keep', ['harder']));
  }
  slot.clean += 1;
  if (gate.tired) return review(result('keep', ['tired']));
  const slow = slowBar(state.velocity, used, log.velocity);
  if (slow) return review(result('keep', ['slowBar']));
  if (t.goal === 'maintain' && lowest < rir + 2) return review(result('keep', ['maintain']));
  const spare = lowest - rir;
  if (spare < 1 && slot.clean < 2) return review(result('keep', ['firstClean']));

  const reasons: Reason[] = [spare >= 1 ? 'reserve' : 'twoClean'];
  const [from, to] = scheme.range;
  if (slot.reps < to) {
    const before = slot.reps;
    slot.reps = Math.min(to, before + (spare >= 2 ? 2 : 1));
    slot.clean = 0;
    return review(result('up', reasons, 'reps', before, slot.reps));
  }
  // The top of the range. Weight grows when it still allows the lower end of the range with the planned reserve
  const capacity = Math.max(maxFrom(used + own, slot.reps + rir), next.max.value * slot.bias);
  const step = spare >= 3 && used * JUMP >= 2 * t.step ? 2 * t.step : t.step;
  const load = round(used + step, 2);
  const reps = Math.floor(repsWith(capacity, load + own) - rir + 1e-6);
  if (reps >= from) {
    slot.load = load;
    slot.reps = clamp(reps, from, to);
    slot.clean = 0;
    return review(result('up', reasons, 'load', used, load));
  }
  // The next plate or dumbbell is too heavy: repetitions go over the range first
  if (slot.reps < to + 4) {
    const before = slot.reps;
    slot.reps += 1;
    slot.clean = 0;
    return review(result('up', [...reasons, 'smallStep'], 'reps', before, slot.reps));
  }
  return review(result('keep', ['smallStep']));

  /** Several sessions together: a plateau or a decline outweighs one good or bad day. */
  function review(r: { state: StrengthState; decision: Decision }) {
    if (next.n - next.changed < 4 * schemesOf(t).length || t.goal === 'maintain') return r;
    const change = longTrend(next);
    if (change === null) return r;
    if (change <= -0.05 || (change <= 0 && gate.tired)) {
      next.light = t.perWeek;
      next.changed = next.n;
      next.extra = Math.max(-1, next.extra - 1);
      return result('deload', [change <= -0.05 ? 'decline' : 'stall', ...(gate.tired ? ['tired' as const] : [])]);
    }
    if (change > 0.002 || r.decision.action === 'up' || state.retest) return r;
    next.changed = next.n;
    const room = !dose.tight && scheme.sets + next.extra + 1 <= (gate.room ?? Math.floor(WEEK_SETS[t.level] / t.perWeek));
    if (next.extra < 2 && room) {
      next.extra += 1;
      return result('moreVolume', ['stall'], 'sets', scheme.sets + next.extra - 1, scheme.sets + next.extra);
    }
    next.retest = true;
    return result('retest', ['stall']);
  }
}

/** Change of the estimated maximum over the last four weeks, compared only within the same kind of session. */
export function longTrend(state: Pick<StrengthState, 'seen'>) {
  const last = state.seen.at(-1);
  if (!last) return null;
  const recent = state.seen.filter((x) => daysBetween(x.day, last.day) <= 42);
  const slopes = [...new Set(recent.map((x) => x.variant))].map((variant) => {
    const own = recent.filter((x) => x.variant === variant).map((x) => ({ day: daysBetween(recent[0]!.day, x.day), value: x.value }));
    return own.length >= 3 && own.at(-1)!.day - own[0]!.day >= 14 ? trend(own) : null;
  }).filter((x) => x !== null);
  return slopes.length ? (slopes.reduce((sum, x) => sum + x, 0) / slopes.length) * 28 : null;
}
/** 10% slower than usual with the same weight. The limit is our own. */
function slowBar(history: StrengthState['velocity'], load: number, value: number | undefined) {
  if (!value) return false;
  const same = history.filter((x) => Math.abs(x.load - load) <= load * 0.025).map((x) => x.value);
  return same.length >= 2 && value < 0.9 * [...same].sort((a, b) => a - b)[Math.floor(same.length / 2)]!;
}

/** What a person with a known maximum would write down. Used for the forecast and in the simulations. */
export function performed(t: StrengthTrack, state: StrengthState, dose: StrengthDose, max: number, p: Pick<PgSettings, 'bodyMass'>): SetLog[] {
  const own = body(t, p.bodyMass);
  const bias = state.slots[dose.variant]?.bias ?? 1;
  const can = expected({ ...state, max: { ...state.max, value: max } }, dose.load, own, bias);
  return Array.from({ length: dose.sets }, () => {
    const reps = Math.min(dose.reps, Math.max(0, Math.floor(can + 1e-6)));
    return { load: dose.load, reps, rir: clamp(Math.round(can - reps), 0, 10) };
  });
}
/** Kilograms on the bar for the estimated maximum. */
export const barMax = (t: StrengthTrack, state: StrengthState, p: Pick<PgSettings, 'bodyMass'>) => Math.max(0, state.max.value - body(t, p.bodyMass));
