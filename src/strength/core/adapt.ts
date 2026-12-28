import { daysBetween } from '@/aerobic/core/days';
import { EXERCISES, type ExerciseId, suits } from './exercises';
import { MAX_REPS, wathan } from './formulas';
import type { Item, LiftDecision, LiftState, SessionDecision, SessionReason, SetLog, StrengthProfile, Symptom } from './types';

export const NEW_LIFT: LiftState = { max: null, clean: 0, missed: 0 };
/** Limits of one change. ACSM 2009 gives 2–10% for an increase. The other numbers are our own. */
export const CHANGE = { up: 0.025, topUp: 0.1, down: 0.05, bigDown: 0.1 } as const;

type P = Pick<StrengthProfile, 'equipment' | 'experience' | 'choice' | 'lifts' | 'bodyMass' | 'step' | 'goal'>;

/** Maximum from a normal set: repetitions done plus repetitions left. */
export function maxFromSet(s: SetLog, bodyMass = 0) {
  if (s.load === null || s.rir === null || s.reps < 1) return null;
  return wathan(s.load + bodyMass, Math.min(s.reps + s.rir, MAX_REPS));
}

/** One exercise after the session. Weight moves on what was done, never by the calendar. */
export function decideLift(item: Item, sets: SetLog[], pain: boolean, p: P, light: boolean): { decision: LiftDecision; state: LiftState } {
  const x = EXERCISES[item.exerciseId];
  const state = p.lifts[item.exerciseId] ?? NEW_LIFT;
  const loaded = x.load !== 'none' && !x.jump;
  const unit = loaded || x.jump ? 'kg' : item.unit;
  const from = loaded ? item.load : x.jump ? item.load : item.reps;
  const make = (action: LiftDecision['action'], reason: LiftDecision['reason'], to: number | null = from, patch: Partial<LiftState> = {}, next?: ExerciseId) => ({ decision: { action, reason, from, to, unit, ...(next && { next }) } as LiftDecision, state: { ...state, ...patch } });

  if (pain) return make('pain', 'pain', from, { blocked: true, clean: 0 });
  if (!sets.length) return make('keep', 'notDone');
  if (x.jump) return make('keep', 'jump');

  const planned = item.sets * item.reps;
  const done = sets.reduce((s, y) => s + Math.min(y.reps, item.reps), 0);
  const share = done / planned;
  const last = sets.at(-1)!;
  const rir = last.rir;

  if (loaded) {
    const body = x.load === 'belt' ? p.bodyMass : 0;
    const used = Math.max(...sets.map((s) => s.load ?? 0));
    const step = x.load === 'hand' ? 1 : p.step;
    if (state.max === null) {
      // The heaviest useful set sets the starting point
      const found = Math.max(0, ...sets.map((s) => maxFromSet(s, body) ?? 0));
      if (!found) return make('keep', 'notDone');
      const least = x.load === 'belt' ? 0 : step;
      return make('start', 'found', Math.max(least, Math.floor((found * item.pct! - body) / step) * step), { max: found, clean: 0, missed: 0 });
    }
    /** The maximum that gives exactly this weight next time. */
    const maxOf = (kg: number, atLeast: number) => Number(Math.max(atLeast, (kg + body) / item.pct! + 0.05).toFixed(1));
    const drop = (k: number, reason: LiftDecision['reason'], missed: number) => {
      const least = x.load === 'belt' ? 0 : step;
      const to = Math.max(least, Math.min(used - step, Math.floor(((used + body) * (1 - k) - body) / step) * step));
      return make('down', reason, to, { max: maxOf(to, 0), clean: 0, missed });
    };
    if (share < 0.8) return state.missed >= 1 ? drop(CHANGE.bigDown, 'missedTwice', 0) : drop(CHANGE.down, 'missedMany', 1);
    if (share < 1) return state.missed >= 1 ? drop(CHANGE.bigDown, 'missedTwice', 0) : make('keep', 'missed', from, { clean: 0, missed: 1 });
    const [low, high] = item.rir!;
    if (rir !== null && rir <= low - 2) return drop(CHANGE.down, 'toFailure', 0);
    // The weight was taken off during the session: the next one starts from there
    if (!light && item.load !== null && last.load !== null && last.load < item.load) return make('down', 'lowered', last.load, { max: maxOf(last.load, 0), clean: 0, missed: 0 });
    if (rir !== null && rir < low) return make('keep', 'reserveLow', from, { clean: 0, missed: 0 });
    if (light) return make('keep', 'light', from, { missed: 0 });
    const easy = rir !== null && rir > high;
    if (!easy && p.goal === 'maintain') return make('keep', 'maintain', from, { clean: state.clean + 1, missed: 0 });
    if (!easy && state.clean < 1) return make('keep', 'firstClean', from, { clean: 1, missed: 0 });
    const total = used + body;
    const jump = step / total;
    // Small dumbbells: one step can be a huge jump, so strength is collected first
    if (jump > CHANGE.topUp && !easy) return make('keep', 'smallStep', from, { max: Number((state.max * (1 + CHANGE.up)).toFixed(1)), clean: 0, missed: 0 });
    const target = Math.max(used + step, Math.floor((total * (1 + CHANGE.up) - body) / step) * step);
    return make('up', easy ? 'reserveHigh' : 'twoClean', target, { max: maxOf(target, 0), clean: 0, missed: 0 });
  }

  const g = x.grow!;
  const amount = item.reps;
  if (share < 0.8) return make('down', 'missedMany', Math.max(g.from, amount - g.step), { amount: Math.max(g.from, amount - g.step), clean: 0, missed: state.missed + 1 });
  if (share < 1) return make('keep', 'missed', from, { clean: 0, missed: state.missed + 1 });
  if (light) return make('keep', 'light');
  const easy = rir !== null && item.rir !== null && rir > item.rir[1];
  if (rir !== null && rir === 0) return make('keep', 'reserveLow', from, { clean: 0, missed: 0 });
  if (!easy && state.clean < 1) return make('keep', 'firstClean', from, { clean: 1, missed: 0 });
  if (amount >= g.to) {
    const next = x.harder;
    if (next && suits(next, p) && !p.lifts[next]?.blocked) return make('harder', 'topAmount', from, { clean: 0 }, next);
    return make('keep', 'top', from, { clean: 0 });
  }
  const to = Math.min(g.to, amount + g.step);
  return make('up', easy ? 'reserveHigh' : 'twoClean', to, { amount: to, clean: 0, missed: 0 });
}

/** Weight for the next set of the same session. */
export function nextSet(item: Item, s: SetLog, step: number): { load: number; why: 'lighter' | 'heavier' } | null {
  if (s.load === null || !item.rir || s.rir === null || EXERCISES[item.exerciseId].jump) return null;
  const by = EXERCISES[item.exerciseId].load === 'hand' ? 1 : step;
  if (s.reps < item.reps || s.rir <= item.rir[0] - 2) {
    const load = Math.max(0, Math.min(s.load - by, Math.floor((s.load * (1 - CHANGE.down)) / by) * by));
    return load < s.load ? { load, why: 'lighter' } : null;
  }
  if (s.rir >= item.rir[1] + 2 && by / Math.max(1, s.load) <= CHANGE.topUp) return { load: Math.max(s.load + by, Math.floor((s.load * (1 + CHANGE.down)) / by) * by), why: 'heavier' };
  return null;
}

export interface SessionOutcome { planned: number; done: number; rpe: number; light: boolean; fatigue: number; wellbeing: number; recovery: number; symptoms: Symptom[] }
/** Expected effort of the whole session, CR10. Our own limits. */
export const SESSION_RPE = [5, 7] as const;
const SEVERE: SessionReason[] = ['veryIncomplete', 'rpeVeryHigh', 'wellnessLow'];

export function decideSession(o: SessionOutcome, p: Pick<StrengthProfile, 'volume' | 'cleanSessions' | 'experience' | 'goal'>, previousDown: boolean): { decision: SessionDecision; clean: number } {
  const from = p.volume;
  const make = (action: SessionDecision['action'], reasons: SessionReason[], to = from, clean = 0) => ({ decision: { action, reasons, from, to }, clean });
  if (o.symptoms.length) return make('pause', ['symptoms']);
  const flags: SessionReason[] = [];
  const share = o.planned ? o.done / o.planned : 1;
  const wellness = (o.fatigue + o.wellbeing + o.recovery) / 3;
  if (share < 0.7) flags.push('veryIncomplete');
  else if (share < 0.9) flags.push('incomplete');
  if (o.rpe >= SESSION_RPE[1] + 2) flags.push('rpeVeryHigh');
  else if (o.rpe > SESSION_RPE[1]) flags.push('rpeHigh');
  if (wellness <= 2) flags.push('wellnessLow');
  else if (wellness < 3) flags.push('wellnessMid');
  if (flags.length >= 2 || flags.some((f) => SEVERE.includes(f))) {
    if (previousDown) return make('easy', [...flags, 'secondDown'], 0);
    return from === 0 ? make('easy', [...flags, 'floor']) : make('down', flags, (from - 1) as 0 | 1);
  }
  if (flags.length) return make('keep', flags);
  const clean = o.light ? p.cleanSessions : p.cleanSessions + 1;
  const top = p.experience === 'trained' && p.goal !== 'maintain' ? 2 : 1;
  // The normal volume returns after two good sessions, an extra set needs four
  if (from < top && clean >= (from === 0 ? 2 : 4)) return make('restore', ['twoFine'], (from + 1) as 1 | 2);
  return make('keep', ['fine'], from, clean);
}

/** Strength holds for about three weeks without training (McMaster 2013). The size of the cut is our own. */
export function breakCut(last: string | null, today: string) {
  if (!last) return 1;
  const gap = daysBetween(last, today);
  return gap <= 21 ? 1 : Math.max(0.8, Number((1 - 0.05 * (Math.floor((gap - 22) / 14) + 1)).toFixed(2)));
}

/** The same exercises with smaller working maximums after a long break. */
export const afterBreak = (lifts: StrengthProfile['lifts'], cut: number): StrengthProfile['lifts'] =>
  cut === 1 ? lifts : Object.fromEntries(Object.entries(lifts).map(([id, s]) => [id, s.max === null ? s : { ...s, max: Number((s.max * cut).toFixed(1)), clean: 0 }]));
