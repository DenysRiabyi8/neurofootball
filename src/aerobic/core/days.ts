import type { Weekday } from './types';

/** Days are 'YYYY-MM-DD' in local time. Noon keeps them safe from clock changes. */
export const parseDay = (day: string) => {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12);
};
const format = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const shiftDay = (day: string, n: number) => {
  const d = parseDay(day);
  d.setDate(d.getDate() + n);
  return format(d);
};
// Plans compare the same few hundred days thousands of times
const noons = new Map<string, number>();
const noon = (day: string) => {
  let at = noons.get(day);
  if (at === undefined) noons.set(day, (at = parseDay(day).getTime()));
  return at;
};
export const daysBetween = (from: string, to: string) => Math.round((noon(to) - noon(from)) / 86_400_000);
export const weekdayOf = (day: string) => parseDay(day).getDay() as Weekday;
/** Monday of the same week. */
export const mondayOf = (day: string) => shiftDay(day, -((weekdayOf(day) + 6) % 7));
