import { daysBetween, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch } from '@/aerobic/core/plan';
import { isHard } from './aerobic';
import type { AerobicType, Level, Outside, Priority, SessionNote, Weekday } from './types';

export interface Item { kind: 'strength' | 'aerobic'; legs: boolean; hard: boolean; type?: AerobicType; /** Place in the list of its kind. */ index: number }
export interface Slot extends Item { day: string; notes: SessionNote[] }

/** Days a week with heavy work for the legs or the heart, matches included. Our own limit. */
export const HARD_DAYS: Record<Level, number> = { new: 3, some: 4, trained: 5, high: 6 };
const NEVER = 1000;
const DROP = 150;

/**
 * Both kinds of training compete for the same recovery. When a week holds too much heavy work, the side
 * that is not the priority gives way: intervals become easy, or a strength day is removed.
 */
export function balance(types: AerobicType[], lifts: number, legs: boolean, other: number, level: Level, priority: Priority) {
  const list = [...types];
  let strength = lifts;
  let cut = false;
  const hard = () => list.filter(isHard).length;
  for (;;) {
    const heavy = legs ? strength : 0;
    if (hard() + heavy + other <= HARD_DAYS[level]) break;
    const fromRuns = hard() > 0 && (priority === 'strength' || strength <= 1 || !legs || (priority === 'both' && hard() >= heavy));
    if (fromRuns) {
      const at = list.map(isHard).lastIndexOf(true);
      list[at] = 'easy';
    } else if (legs && strength > 1) strength--;
    else break;
    cut = true;
  }
  return { types: list, lifts: strength, cut };
}

export interface WeekInput {
  from: string;
  items: Item[];
  days: Weekday[];
  double: boolean;
  priority: Priority;
  outside: Pick<Outside, 'calendar' | 'strPlan' | 'aeroPlan'>;
}
/** Penalty of one day for one session. A higher number is a worse day. */
function dayCost(x: Item, day: string, w: WeekInput) {
  if (!w.days.includes(weekdayOf(day))) return NEVER;
  const { calendar, strPlan, aeroPlan } = w.outside;
  if (isMatch(calendar, day)) return NEVER;
  const heavy = x.hard || (x.kind === 'strength' && x.legs);
  let cost = 0;
  if (isMatch(calendar, shiftDay(day, 1))) cost += heavy ? 200 : 20;
  if (isMatch(calendar, shiftDay(day, 2))) cost += heavy ? (x.kind === 'strength' ? 40 : 30) : 0;
  if (isMatch(calendar, shiftDay(day, -1))) cost += heavy ? 160 : 0;
  if (isMatch(calendar, shiftDay(day, -2))) cost += heavy ? 35 : 0;
  if (calendar.teamDays.includes(weekdayOf(day))) cost += x.hard ? 25 : 12;
  // Active plans of the other two sections keep their days
  const lifting = (d: string) => !!strPlan?.sessions.some((s) => s.day === d && !s.light);
  const running = (d: string) => !!aeroPlan?.sessions.some((s) => s.day === d && s.kind !== 'easy');
  if (lifting(day) || aeroPlan?.sessions.some((s) => s.day === day)) cost += 60;
  if (heavy && [-1, 1].some((n) => lifting(shiftDay(day, n)) || running(shiftDay(day, n)))) cost += 18;
  return cost;
}
/** Penalty of two sessions. `ahead` is how many days after `a` comes `b`, counted round the week. */
function pairCost(a: Item, b: Item, ahead: number, w: WeekInput) {
  const gap = Math.min(ahead, 7 - ahead);
  const strength = (x: Item) => x.kind === 'strength';
  if (gap === 0) {
    if (a.kind === b.kind || !w.double) return NEVER;
    const run = strength(a) ? b : a;
    // Six hours apart is worse than a day apart for both qualities (Robineau 2016)
    return run.hard ? 45 : 14;
  }
  if (strength(a) && strength(b)) return gap === 1 ? (a.legs ? 90 : 50) : gap === 2 ? 3 : 0;
  if (a.hard && b.hard) return gap === 1 ? 70 : 0;
  if (strength(a) !== strength(b)) {
    const run = strength(a) ? b : a;
    const lift = strength(a) ? a : b;
    if (gap > 1 || !lift.legs) return 0;
    // Intervals on sore legs lose more than lifting a day after intervals
    const liftFirst = strength(a) === (ahead === 1);
    return run.hard ? (liftFirst ? 26 : 16) : run.type === 'long' ? 8 : 0;
  }
  // A long session next to intervals
  return gap === 1 && (a.type === 'long' || b.type === 'long') && (a.hard || b.hard) ? 10 : gap === 1 ? 1 : 0;
}

/** Puts one week of sessions on days. The same input always gives the same days. */
export function placeWeek(w: WeekInput): { slots: Slot[]; dropped: Item[] } {
  const days = Array.from({ length: 7 }, (_, i) => i);
  // Heavy work chooses first, easy sessions fill what is left
  const order = [...w.items].sort((a, b) => Number(b.kind === 'strength' ? b.legs : b.hard) - Number(a.kind === 'strength' ? a.legs : a.hard) || Number(b.hard || b.type === 'long') - Number(a.hard || a.type === 'long'));
  const own = order.map((x) => days.map((d) => dayCost(x, shiftDay(w.from, d), w)));
  const at: (number | null)[] = order.map(() => null);
  // The next week repeats this one, so Sunday and Monday are neighbours
  const ahead = (a: number, b: number) => (b - a + 7) % 7;
  const costOf = (i: number, d: number) => own[i]![d]! + order.reduce((sum, x, j) => (j === i || at[j] === null || at[j] === undefined ? sum : sum + pairCost(order[i]!, x, ahead(d, at[j]!), w)), 0);
  const best = (i: number) => days.reduce((a, d) => (costOf(i, d) < costOf(i, a) - 1e-9 ? d : a), 0);
  order.forEach((_, i) => {
    const d = best(i);
    at[i] = costOf(i, d) < DROP ? d : null;
  });
  for (let round = 0; round < 6; round++) {
    let moved = false;
    order.forEach((_, i) => {
      const now = at[i];
      const d = best(i);
      if (costOf(i, d) < DROP && (now === null || now === undefined || costOf(i, d) < costOf(i, now) - 1e-9)) {
        at[i] = d;
        moved = true;
      }
    });
    if (!moved) break;
  }
  const slots = order.flatMap((x, i) => {
    const d = at[i];
    if (d === null || d === undefined) return [];
    const day = shiftDay(w.from, d);
    const notes: SessionNote[] = [];
    if (order.some((_, j) => j !== i && at[j] === d)) notes.push('sameDay');
    if ([-2, -1, 1, 2].some((n) => isMatch(w.outside.calendar, shiftDay(day, n)))) notes.push('match');
    if (w.outside.calendar.teamDays.includes(weekdayOf(day))) notes.push('team');
    if ([w.outside.strPlan, w.outside.aeroPlan].some((p) => p?.sessions.some((s) => s.day === day))) notes.push('otherPlan');
    return [{ ...x, day, notes }];
  }).sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : a.kind === 'strength' ? -1 : 1));
  return { slots, dropped: order.filter((_, i) => at[i] === null) };
}

/** First day from `day` on where the session fits, or null within the next `limit` days. */
export function nextFree(day: string, limit: number, fits: (d: string) => boolean) {
  for (let n = 0; n <= limit; n++) if (fits(shiftDay(day, n))) return shiftDay(day, n);
  return null;
}
export const weekOf = (start: string, day: string) => Math.floor(daysBetween(start, day) / 7);
