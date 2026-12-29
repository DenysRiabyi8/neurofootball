import { shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch } from '@/aerobic/core/plan';
import { isHard } from './aerobic';
import { type Input, type Plan, startDay } from './engine';
import { weekOf } from './schedule';
import type { AerobicTrack, Decision, PgLog, PlannedDay, SessionNote, StrengthDose } from './types';

/** Everything that stands on one day, done or planned. */
export interface DayInfo { logs: PgLog[]; planned: PlannedDay[]; match: boolean; team: boolean; other: boolean; missed: boolean }
export function dayInfo(x: Input, plan: Pick<Plan, 'days'>, day: string): DayInfo {
  const { calendar, strPlan, aeroPlan } = x.outside;
  return {
    logs: x.logs.filter((l) => l.day === day), planned: plan.days.filter((d) => d.day === day),
    match: isMatch(calendar, day), team: calendar.teamDays.includes(weekdayOf(day)),
    other: day >= x.today && [strPlan, aeroPlan].some((p) => p?.sessions.some((s) => s.day === day)),
    missed: day < x.today && x.changes.some((c) => c.type === 'missed' && c.day === day),
  };
}

/** The hardest thing of a day. 'unknown' stands for days before the first goal. */
type Load = 'hard' | 'easy' | 'rest' | 'unknown';
function loadOf(x: Input, plan: Pick<Plan, 'days'>, day: string): Load {
  const d = dayInfo(x, plan, day);
  const { strLogs, aeroLogs } = x.outside;
  const types = [...d.logs.flatMap((l) => (l.aerobic ? [l.aerobic.planned.type] : [])), ...d.planned.flatMap((s) => (s.aerobic ? [s.aerobic.dose.type] : []))];
  if (d.match || d.team || d.other || [...d.logs, ...d.planned].some((s) => s.kind === 'strength') || types.some(isHard) || strLogs.some((l) => l.day === day) || aeroLogs.some((l) => l.day === day)) return 'hard';
  if (types.length) return 'easy';
  return x.tracks.length && x.tracks.every((t) => startDay(t) > day) ? 'unknown' : 'rest';
}

export type DayReason = 'afterRest' | 'afterEasy' | 'spread' | 'free' | 'easyAfter' | 'easyBefore' | 'easyBetween';
/** Notes that already say why the day or the load is like this, the strongest first. */
const TOLD: SessionNote[] = ['moved', 'match', 'recovery', 'deload', 'check', 'taper', 'afterBreak', 'hardLimit', 'sameDay', 'otherPlan', 'team'];
/** Why this session stands on this day. Every reason is read from the plan and the records. */
export function whyDay(x: Input, plan: Pick<Plan, 'days'>, s: PlannedDay): { notes: SessionNote[]; reason: DayReason | null } {
  const notes = TOLD.filter((n) => s.notes.includes(n));
  if (notes.length) return { notes, reason: null };
  const before = loadOf(x, plan, shiftDay(s.day, -1));
  if (s.aerobic && !isHard(s.aerobic.dose.type)) return { notes, reason: before === 'hard' ? 'easyAfter' : loadOf(x, plan, shiftDay(s.day, 1)) === 'hard' ? 'easyBefore' : 'easyBetween' };
  return { notes, reason: ({ rest: 'afterRest', easy: 'afterEasy', hard: 'spread', unknown: 'free' } as const)[before] };
}

/** The last decision about the same kind of session. Another kind has its own numbers. */
export function lastDecision(x: Pick<Input, 'logs'>, s: PlannedDay, trackId: string): Decision | null {
  const variant = s.strength.find((e) => e.trackId === trackId)?.dose.variant;
  for (const l of [...x.logs].reverse()) {
    if (l.aerobic?.trackId === trackId && l.aerobic.planned.type === s.aerobic?.dose.type) return l.aerobic.decision;
    const e = l.strength.find((y) => y.trackId === trackId);
    if (e && e.planned.variant === variant) return e.decision;
  }
  return null;
}

export interface WeekSum { week: number; start: string; minutes: number; kilos: number; lifts: number; top: number; check: boolean; past: boolean }
const kilosOf = (d: StrengthDose) => d.load * d.reps * d.sets;
/** Minutes and kilograms stay apart: they load the body in different ways. */
export function weekSums(x: Input, plan: Pick<Plan, 'days' | 'week'>): WeekSum[] {
  const { start, weeks } = x.settings;
  const run = x.tracks.find((t): t is AerobicTrack => t.kind === 'aerobic');
  return Array.from({ length: weeks }, (_, week) => {
    const logs = x.logs.filter((l) => weekOf(start, l.day) === week);
    const days = plan.days.filter((d) => d.week === week);
    const sets = logs.flatMap((l) => l.strength.flatMap((e) => e.sets));
    const doses = days.flatMap((d) => d.strength.map((e) => e.dose));
    return {
      week, start: shiftDay(start, week * 7), past: week < plan.week, check: days.some((d) => d.notes.includes('check')),
      minutes: run ? Math.round([...logs.map((l) => l.aerobic?.minutes ?? 0), ...days.map((d) => d.aerobic?.dose.minutes ?? 0)].reduce((a, b) => a + b, 0)) : 0,
      kilos: Math.round(sets.reduce((a, s) => a + s.load * s.reps, 0) + doses.reduce((a, d) => a + kilosOf(d), 0)),
      lifts: logs.filter((l) => l.kind === 'strength').length + days.filter((d) => d.kind === 'strength').length,
      top: Math.max(0, ...sets.filter((s) => s.reps > 0).map((s) => s.load), ...doses.map((d) => d.load)),
    };
  });
}
