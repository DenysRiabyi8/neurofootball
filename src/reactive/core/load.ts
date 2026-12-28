import { daysBetween, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { matchDistance } from '@/aerobic/core/plan';
import type { AerobicLog, AerobicPlan, AerobicProfile } from '@/aerobic/core/types';
import type { StrengthLog, StrengthPlan } from '@/strength/core/types';
import type { ReactiveTrainingSession, Season } from './types';

export type LoadReason = 'match' | 'matchTomorrow' | 'matchAfter' | 'strength' | 'aerobic' | 'team' | 'tiredBody' | 'tiredMind' | 'hold' | 'inSeason' | 'offSeason';
export interface LoadInput {
  day: string;
  calendar: AerobicProfile;
  aeroPlans: AerobicPlan[];
  strPlans: StrengthPlan[];
  aeroLogs: Pick<AerobicLog, 'day' | 'rpe' | 'at' | 'kind'>[];
  strLogs: Pick<StrengthLog, 'day' | 'rpe' | 'at'>[];
  sessions: Pick<ReactiveTrainingSession, 'day' | 'cognitive' | 'physical' | 'at'>[];
  season: Season;
}
export interface LoadAdvice { level: 'free' | 'light' | 'activation'; reasons: LoadReason[]; matchTo: number | null }

const HIGH = 8;
const LIGHTENS: LoadReason[] = ['match', 'matchTomorrow', 'matchAfter', 'strength', 'aerobic', 'tiredBody', 'tiredMind', 'hold'];

/**
 * Lists what stands around the day. Physical and mental tiredness stay separate reasons:
 * there is no accepted formula that adds one to the other.
 */
export function dayLoad(x: LoadInput): LoadAdvice {
  const { day, calendar } = x;
  const reasons: LoadReason[] = [];
  const { since, to } = matchDistance(calendar, day);
  if (to === 0) reasons.push('match');
  else if (to === 1) reasons.push('matchTomorrow');
  if (since === 1) reasons.push('matchAfter');
  if (calendar.hold) reasons.push('hold');
  if (x.strPlans.some((p) => p.active && p.sessions.some((s) => s.day === day && !s.light))) reasons.push('strength');
  if (x.aeroPlans.some((p) => p.active && p.sessions.some((s) => s.day === day && s.kind !== 'easy' && !s.light))) reasons.push('aerobic');
  if (calendar.teamDays.includes(weekdayOf(day)) && to !== 0) reasons.push('team');

  const recent = (d: string) => {
    const n = daysBetween(d, day);
    return n === 0 || n === 1;
  };
  if ([...x.aeroLogs, ...x.strLogs].some((l) => recent(l.day) && l.rpe >= HIGH) || x.sessions.some((s) => recent(s.day) && (s.physical ?? 0) >= HIGH)) reasons.push('tiredBody');
  if (x.sessions.some((s) => recent(s.day) && (s.cognitive ?? 0) >= HIGH)) reasons.push('tiredMind');
  if (x.season === 'off') reasons.push('offSeason');
  if (x.season === 'in') reasons.push('inSeason');
  const near = to === 0 || to === 1;
  return { level: near ? 'activation' : reasons.some((r) => LIGHTENS.includes(r)) ? 'light' : 'free', reasons, matchTo: to };
}
export const nextDay = (day: string) => shiftDay(day, 1);
