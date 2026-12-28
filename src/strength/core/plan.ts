import { daysBetween, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch, matchDistance } from '@/aerobic/core/plan';
import type { AerobicProfile, PlannedSession } from '@/aerobic/core/types';
import type { Phase, PlannedStrength, StrengthGoal, StrengthNote, StrengthPlan, StrengthProfile, StrengthWeekNote, Template, Weeks } from './types';

/** Match and team days are kept once, in the running profile. Both modules read them from there. */
export type Calendar = AerobicProfile;

const RECOVERY: Record<Weeks, number[]> = { 4: [4], 6: [6], 8: [4, 8], 12: [4, 8, 12] };

/** Order from learning to heavy or fast work. Coaching practice: studies do not show one best order. */
export function phaseOf(week: number, weeks: Weeks, goal: StrengthGoal, experience: StrengthProfile['experience']): Phase {
  const part = (week - 1) / weeks;
  if (experience === 'new') return week <= 2 ? 'tech' : part < 2 / 3 ? 'base' : 'strength';
  if (goal === 'maintain') return 'maintain';
  if (part < (experience === 'trained' ? 1 / 4 : 1 / 3)) return 'base';
  if (part < 2 / 3) return 'strength';
  return goal === 'power' ? 'power' : 'heavy';
}

/** 0: no strength session, 1: short one, 2: any. */
export function liftFit(c: Calendar, day: string): 0 | 1 | 2 {
  const { since, to } = matchDistance(c, day);
  if ((since !== null && since < 3) || (to !== null && to < 2)) return 0;
  return to === 2 ? 1 : 2;
}
/** Nordic curls leave soreness for two days: none within three days before a match (after Lovell 2018). */
export const nearMatch = (c: Calendar, day: string) => {
  const { to } = matchDistance(c, day);
  return to !== null && to <= 3;
};

export function weeklyTarget(p: StrengthProfile, c: Calendar, matches: number): { count: number; note: StrengthWeekNote | null } {
  if (matches >= 2) return { count: 1, note: 'matches' };
  if (matches === 1 && p.perWeek > 2) return { count: 2, note: 'match' };
  if (c.teamDays.length >= 5 && p.perWeek > 2) return { count: 2, note: 'load' };
  return { count: p.perWeek, note: null };
}

type Runs = Pick<PlannedSession, 'day' | 'kind'>[];
const hardRun = (runs: Runs, day: string) => runs.some((r) => r.day === day && r.kind !== 'easy');
const testRun = (runs: Runs, day: string) => runs.some((r) => r.day === day && r.kind === 'test');

/** Lower is better. The weights are our own: a free day first, then the day of easy work, then a shared hard day. */
export function dayCost(c: Calendar, runs: Runs, day: string) {
  return (hardRun(runs, day) ? 4 : 0) + (hardRun(runs, shiftDay(day, 1)) ? 3 : 0) + (testRun(runs, shiftDay(day, 1)) ? 6 : 0) + (runs.some((r) => r.day === day && r.kind === 'easy') ? 1 : 0) + (c.teamDays.includes(weekdayOf(day)) ? 2 : 0) + (liftFit(c, day) === 1 ? 4 : 0);
}
const allowed = (c: Calendar, runs: Runs, day: string) => liftFit(c, day) > 0 && !testRun(runs, day);
const apart = (day: string, others: string[]) => others.every((x) => Math.abs(daysBetween(x, day)) >= 2);

function pickDays(days: string[], count: number, taken: string[], cost: (d: string) => number): string[] {
  let best: string[] = [];
  let score = Infinity;
  const walk = (from: number, chosen: string[], sum: number) => {
    if (chosen.length > best.length || (chosen.length === best.length && sum < score)) [best, score] = [chosen, sum];
    if (chosen.length === count) return;
    for (let i = from; i < days.length; i++) if (apart(days[i]!, [...taken, ...chosen])) walk(i + 1, [...chosen, days[i]!], sum + cost(days[i]!));
  };
  walk(0, [], 0);
  return best;
}

const templatesFor = (count: number): Template[] => (count === 1 ? ['F'] : count === 2 ? ['A', 'B'] : ['A', 'B', 'C']);

export interface StrengthPlanInput {
  id: string;
  createdAt: number;
  start: string;
  weeks: Weeks;
  profile: StrengthProfile;
  calendar: Calendar;
  runs: Runs;
  today: string;
  /** Finished or past sessions, and days the player moved by hand. */
  fixed?: PlannedStrength[];
}

export function buildStrengthPlan({ id, createdAt, start, weeks, profile: p, calendar: c, runs, today, fixed = [] }: StrengthPlanInput): StrengthPlan {
  const sessions: PlannedStrength[] = [...fixed];
  const weekNotes: StrengthWeekNote[][] = [];
  const make = (day: string, week: number, kind: PlannedStrength['kind'], template: Template): PlannedStrength => {
    const phase = phaseOf(week, weeks, p.goal, p.experience);
    const short = liftFit(c, day) === 1;
    const recovery = RECOVERY[weeks].includes(week);
    const notes: StrengthNote[] = [];
    if (recovery) notes.push('deload');
    if (short) notes.push('md2');
    if (hardRun(runs, day)) notes.push('withRun');
    if (hardRun(runs, shiftDay(day, 1))) notes.push('beforeRun');
    if (c.teamDays.includes(weekdayOf(day))) notes.push('teamDay');
    return { id: `s${week}-${kind}-${day}`, day, week, kind, template, phase, light: recovery || short, noEccentric: nearMatch(c, day), notes };
  };

  for (let week = 1; week <= weeks; week++) {
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(start, (week - 1) * 7 + i));
    const notes: StrengthWeekNote[] = [];
    if (RECOVERY[weeks].includes(week)) notes.push('deload');
    if (phaseOf(week, weeks, p.goal, p.experience) === 'tech') notes.push('tech');
    const old = fixed.filter((s) => s.week === week);
    const open = days.filter((d) => d >= today && !old.some((s) => s.day === d) && p.days.includes(weekdayOf(d)) && !isMatch(c, d) && allowed(c, runs, d));
    const { count, note } = weeklyTarget(p, c, days.filter((d) => isMatch(c, d)).length);
    if (note) notes.push(note);
    const testing = week === weeks && !old.some((s) => s.kind === 'test');
    const chosen = pickDays(open, Math.max(0, count - old.length), sessions.map((s) => s.day), (d) => dayCost(c, runs, d));
    const future = days.at(-1)! >= today;
    // The last week ends with the repeated tests, on the freshest day
    const testDay = testing ? [...chosen].reverse().find((d) => liftFit(c, d) === 2 && !hardRun(runs, d)) : undefined;
    if (testing && !testDay && future) notes.push('noTestDay');
    const names = templatesFor(count);
    let n = old.filter((s) => s.kind === 'lift').length;
    for (const day of chosen) {
      if (day === testDay) sessions.push(make(day, week, 'test', 'F'));
      else sessions.push(make(day, week, 'lift', names[n++ % names.length]!));
    }
    if (future && days[0]! >= today && old.length + chosen.length < count) notes.push(old.length + chosen.length ? 'fewDays' : 'noDays');
    weekNotes.push(notes);
  }
  return { id, active: true, createdAt, start, weeks, goal: p.goal, sessions: sessions.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)), weekNotes };
}

/** After any change around the plan: the past and hand-moved days stay, the rest is laid out again. */
export function replanStrength(plan: StrengthPlan, profile: StrengthProfile, calendar: Calendar, runs: Runs, today: string, done: Set<string>): StrengthPlan {
  const fixed = plan.sessions.flatMap((s) => {
    if (s.day < today || done.has(s.id)) return [s];
    if (!s.moved || isMatch(calendar, s.day) || !allowed(calendar, runs, s.day)) return [];
    const short = liftFit(calendar, s.day) === 1;
    return [{ ...s, light: s.notes.includes('deload') || short, noEccentric: nearMatch(calendar, s.day) }];
  });
  const next = buildStrengthPlan({ id: plan.id, createdAt: plan.createdAt, start: plan.start, weeks: plan.weeks, profile: { ...profile, goal: plan.goal }, calendar, runs, today, fixed });
  return { ...next, active: plan.active };
}

export function strengthMoves(plan: StrengthPlan, s: PlannedStrength, c: Calendar, runs: Runs, today: string) {
  const others = plan.sessions.filter((x) => x.id !== s.id).map((x) => x.day);
  return Array.from({ length: 15 }, (_, i) => shiftDay(s.day, i - 7)).filter((d) => d >= today && d !== s.day && d >= plan.start && !isMatch(c, d) && allowed(c, runs, d) && (s.kind === 'lift' || liftFit(c, d) === 2) && apart(d, others));
}
/** A moved session takes the rules of its new day. */
export function moveStrength(s: PlannedStrength, day: string, c: Calendar, runs: Runs): PlannedStrength {
  const deload = s.notes.includes('deload');
  const short = liftFit(c, day) === 1;
  const notes: StrengthNote[] = [...(deload ? ['deload' as const] : []), ...(short ? ['md2' as const] : []), ...(hardRun(runs, day) ? ['withRun' as const] : []), ...(hardRun(runs, shiftDay(day, 1)) ? ['beforeRun' as const] : []), ...(c.teamDays.includes(weekdayOf(day)) ? ['teamDay' as const] : [])];
  return { ...s, day, moved: true, light: deload || short, noEccentric: nearMatch(c, day), notes };
}
