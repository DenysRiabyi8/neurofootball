import { daysBetween, shiftDay, weekdayOf } from './days';
import { fitDose, PROTOCOLS, referenceFor } from './protocols';
import type { AerobicPlan, AerobicProfile, Fitness, PlanNote, PlannedSession, ProtocolId, TestId, WeekNote, Weeks } from './types';

export const isMatch = (p: AerobicProfile, day: string) => p.matches[day] ?? (p.matchWeekday !== null && weekdayOf(day) === p.matchWeekday);

/** Distance to the nearest match on each side, or null when there is none within a week. */
export function matchDistance(p: AerobicProfile, day: string) {
  const find = (step: 1 | -1) => {
    for (let n = 0; n <= 7; n++) if (isMatch(p, shiftDay(day, n * step))) return n;
    return null;
  };
  return { since: find(-1), to: find(1) };
}

/** 2: good for intervals, 1: short version only (two days before a match), 0: not a day for intervals. */
export function keyFit(p: AerobicProfile, day: string): 0 | 1 | 2 {
  const { since, to } = matchDistance(p, day);
  if (since !== null && since < 3) return 0;
  if (to !== null && to < 2) return 0;
  return to === 2 ? 1 : 2;
}
export function easyFit(p: AerobicProfile, day: string) {
  const { since, to } = matchDistance(p, day);
  return since !== 0 && (to === null || to >= 2);
}

const RECOVERY_WEEKS: Record<Weeks, number[]> = { 4: [4], 6: [4, 6], 8: [4, 8], 12: [4, 8, 12] };
const TEST_WEEKS: Record<Weeks, number[]> = { 4: [4], 6: [6], 8: [4, 8], 12: [4, 8, 12] };
/** Beginners run easily for two weeks before the first intervals. */
const BASE_WEEKS = 2;

const LONG: ProtocolId[] = ['long', 'four', 'masref'];
const SHORT: ProtocolId[] = ['s3030', 's3015', 's15'];
const FALLBACK: Record<'long' | 'short', ProtocolId> = { long: 'four', short: 's3030' };

/** From longer and calmer work to faster and more specific. */
export function pickProtocol(family: 'long' | 'short', week: number, weeks: Weeks, f: Fitness, p: AerobicProfile): ProtocolId {
  const phase = Math.min(2, Math.floor(((week - 1) / weeks) * 3));
  let id = (family === 'long' ? LONG : SHORT)[phase]!;
  if (family === 'short' && phase === 2 && week % 2 === 0) id = 'football';
  if (p.experience === 'new' && (id === 's15' || id === 'football')) id = 's3015';
  return referenceFor(PROTOCOLS[id], f) ? id : FALLBACK[family];
}

export function keyTarget(p: AerobicProfile, matchesInWeek: number): { count: number; note: WeekNote | null } {
  if (matchesInWeek >= 1) return { count: 1, note: 'oneKeyMatch' };
  if (p.teamDays.length >= 5) return { count: 1, note: 'oneKeyLoad' };
  return { count: 2, note: null };
}
const easyTarget = (p: AerobicProfile) => (p.teamDays.length >= 4 ? 0 : p.teamDays.length >= 2 ? 1 : 2);

export interface PlanInput {
  id: string;
  createdAt: number;
  start: string;
  weeks: Weeks;
  profile: AerobicProfile;
  fitness: Fitness;
  retest: TestId;
  today: string;
  /** Sessions that already happened stay where they were. */
  fixed?: PlannedSession[];
}

export function buildPlan(input: PlanInput): AerobicPlan {
  const { start, weeks, profile: p, fitness, retest, today, fixed = [] } = input;
  const sessions: PlannedSession[] = [...fixed];
  const weekNotes: WeekNote[][] = [];
  let keyNumber = 0;

  for (let week = 1; week <= weeks; week++) {
    const days = Array.from({ length: 7 }, (_, i) => shiftDay(start, (week - 1) * 7 + i));
    const recovery = RECOVERY_WEEKS[weeks].includes(week);
    const testing = TEST_WEEKS[weeks].includes(week);
    const base = p.experience === 'new' && week <= BASE_WEEKS;
    const notes: WeekNote[] = [];
    if (recovery) notes.push('deload');
    if (base) notes.push('base');

    const old = fixed.filter((s) => s.week === week);
    const taken = new Set(old.map((s) => s.day));
    const open = days.filter((d) => d >= today && !taken.has(d) && p.days.includes(weekdayOf(d)) && !isMatch(p, d));
    const hardDays = () => sessions.filter((s) => s.kind !== 'easy').map((s) => s.day);
    const spaced = (d: string, others = hardDays()) => others.every((x) => Math.abs(daysBetween(x, d)) >= 2);

    // The test comes first: it needs the freshest day of the week
    if (testing && !old.some((s) => s.kind === 'test')) {
      const day = [...open].reverse().find((d) => keyFit(p, d) === 2 && spaced(d) && !p.teamDays.includes(weekdayOf(d))) ?? [...open].reverse().find((d) => keyFit(p, d) === 2 && spaced(d));
      if (day) {
        sessions.push({ id: `w${week}-test`, day, week, kind: 'test', testId: retest, light: false, notes: [] });
        taken.add(day);
      } else if (days.at(-1)! >= today) notes.push('noTestDay');
    }

    const matches = days.filter((d) => isMatch(p, d)).length;
    const target = keyTarget(p, matches);
    if (target.note && !base) notes.push(target.note);
    const already = sessions.filter((s) => s.week === week && s.kind !== 'easy').length;
    const wanted = base ? 0 : Math.max(0, target.count - already);
    const chosen = bestKeyDays(open.filter((d) => !taken.has(d) && keyFit(p, d) > 0 && spaced(d)), wanted, p);
    if (!chosen.length && wanted && !already && days.at(-1)! >= today) notes.push(matches ? 'noKeyMatch' : 'noDays');
    // Families take turns through the whole program, so one session a week still covers both
    keyNumber += old.filter((s) => s.kind === 'key').length;
    for (const day of chosen) {
      const family = keyNumber++ % 2 ? 'short' : 'long';
      const md2 = keyFit(p, day) === 1;
      const why: PlanNote[] = [];
      if (recovery) why.push('deload');
      if (md2) why.push('md2');
      if (p.teamDays.includes(weekdayOf(day))) why.push('teamDay');
      if (target.count === 1) why.push('alternate');
      sessions.push({ id: `w${week}-key-${day}`, day, week, kind: 'key', protocolId: pickProtocol(family, week, weeks, fitness, p), light: recovery || md2, notes: why });
      taken.add(day);
    }

    const easyCount = Math.max(0, (base ? 3 : easyTarget(p)) - old.filter((s) => s.kind === 'easy').length);
    const easyDays = open.filter((d) => !taken.has(d) && easyFit(p, d)).sort((a, b) => Number(p.teamDays.includes(weekdayOf(a))) - Number(p.teamDays.includes(weekdayOf(b))) || spread(b, sessions) - spread(a, sessions) || (a < b ? -1 : 1));
    for (const day of easyDays.slice(0, easyCount)) {
      sessions.push({ id: `w${week}-easy-${day}`, day, week, kind: 'easy', protocolId: 'easy', light: recovery, notes: base ? ['base'] : recovery ? ['deload'] : [] });
    }
    weekNotes.push(notes);
  }
  return { id: input.id, active: true, createdAt: input.createdAt, start, weeks, goal: p.goal, sessions: sessions.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0)), weekNotes };
}

const spread = (d: string, all: PlannedSession[]) => Math.min(3, ...all.map((s) => Math.abs(daysBetween(s.day, d))));

/** One or two days at least 48 hours apart, away from matches and team training when there is a choice. */
function bestKeyDays(days: string[], count: number, p: AerobicProfile): string[] {
  const cost = (d: string) => (p.teamDays.includes(weekdayOf(d)) ? 3 : 0) + (keyFit(p, d) === 1 ? 4 : 0);
  if (count === 0) return [];
  if (count >= 2) {
    let best: string[] = [];
    let score = Infinity;
    for (const a of days) for (const b of days) {
      const gap = daysBetween(a, b);
      if (gap < 2) continue;
      const s = cost(a) + cost(b) + (gap === 2 ? 1 : 0);
      if (s < score) [best, score] = [[a, b], s];
    }
    if (best.length) return best;
  }
  const one = [...days].sort((a, b) => cost(a) - cost(b) || (a < b ? -1 : 1))[0];
  return one ? [one] : [];
}

/** Changed calendar, test or settings: the past stays, everything ahead is laid out again. */
export function replan(plan: AerobicPlan, profile: AerobicProfile, fitness: Fitness, retest: TestId, today: string, doneIds: Set<string>): AerobicPlan {
  const fixed = plan.sessions.filter((s) => s.day < today || doneIds.has(s.id));
  const next = buildPlan({ id: plan.id, createdAt: plan.createdAt, start: plan.start, weeks: plan.weeks, profile: { ...profile, goal: plan.goal }, fitness, retest, today, fixed });
  return { ...next, active: plan.active };
}

/** Days within a week where the session may be moved by the same rules. */
export function moveOptions(plan: AerobicPlan, s: PlannedSession, p: AerobicProfile, today: string) {
  const others = plan.sessions.filter((x) => x.id !== s.id);
  const hard = others.filter((x) => x.kind !== 'easy').map((x) => x.day);
  return Array.from({ length: 15 }, (_, i) => shiftDay(s.day, i - 7)).filter((d) => {
    if (d < today || d === s.day || d < plan.start || others.some((x) => x.day === d) || isMatch(p, d)) return false;
    if (s.kind === 'easy') return easyFit(p, d);
    return keyFit(p, d) === 2 && hard.every((x) => Math.abs(daysBetween(x, d)) >= 2);
  });
}

/** The dose is not stored in the plan: it always follows the latest decision. */
export function plannedDose(s: PlannedSession, p: AerobicProfile) {
  const protocol = PROTOCOLS[s.protocolId!];
  return fitDose(protocol, p.dose[protocol.family], p.minutes, s.light);
}
