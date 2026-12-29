import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { db } from '@/database/db';
import { useData } from '@/hooks/useData';
import { dayKey } from '@/utils/date';
import { parseDay } from '../core/days';
import { estimatedHrMax } from '../core/formulas';
import { doneIds } from '../core/stats';
import { currentFitness } from '../core/tests';
import type { AerobicLog, AerobicPlan, AerobicProfile, AerobicTest, Fitness } from '../core/types';
import { defaultAerobicProfile } from '../service';
import type { StrengthLog } from '@/strength/core/types';
import { en } from '../text/en';
import { uk } from '../text/uk';

export interface AeroData {
  profile: AerobicProfile;
  ready: boolean;
  /** Newest first. */
  tests: AerobicTest[];
  logs: AerobicLog[];
  plan: AerobicPlan | null;
  done: Set<string>;
  fitness: Fitness;
  estimatedHr: number | null;
  /** Strength days ahead and finished strength sessions: they share the calendar. */
  lifting: { planned: Set<string>; logs: Pick<StrengthLog, 'day' | 'rpe' | 'load'>[] };
  today: string;
}
const Context = createContext<AeroData | null>(null);

const load = async () => {
  const [profile, tests, logs, plans, strengthPlans, strengthLogs] = await Promise.all([db.aeroProfile.get('me'), db.aeroTests.orderBy('at').reverse().toArray(), db.aeroLogs.orderBy('at').reverse().toArray(), db.aeroPlans.toArray(), db.strPlans.toArray(), db.strLogs.toArray()]);
  const lifting = { planned: new Set(strengthPlans.find((p) => p.active)?.sessions.map((s) => s.day)), logs: strengthLogs };
  return { profile, tests, logs, plan: plans.find((p) => p.active) ?? null, lifting };
};

export function AeroProvider({ children }: { children: ReactNode }) {
  const { profile: user } = useData();
  const raw = useLiveQuery(load, []);
  const today = dayKey();
  const value = useMemo<AeroData | null>(() => {
    if (!raw) return null;
    const profile = raw.profile ?? defaultAerobicProfile();
    const estimatedHr = user.age ? estimatedHrMax(user.age) : null;
    return { ...raw, profile, ready: !!raw.profile?.updatedAt, estimatedHr, fitness: currentFitness(raw.tests, profile.hrMax, estimatedHr), done: raw.plan ? doneIds(raw.plan, raw.logs, raw.tests) : new Set(), today };
  }, [raw, user.age, today]);
  return value && <Context value={value}>{children}</Context>;
}
export function useAero() {
  const d = useContext(Context);
  if (!d) throw new Error('useAero outside AeroProvider');
  return d;
}
export const useA = () => (useData().prefs.lang === 'en' ? en : uk);

/** Numbers and dates in the language of the interface. */
export function useFormat() {
  const { lang } = useData().prefs;
  return useMemo(() => {
    const locale = lang === 'uk' ? 'uk-UA' : 'en-GB';
    const num = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
    const one = new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 });
    const day = new Intl.DateTimeFormat(locale, { weekday: 'long', day: 'numeric', month: 'long' });
    const short = new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short' });
    const month = new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric' });
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' });
    const up = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
    return {
      num: (n: number) => num.format(n), speed: (n: number) => one.format(n),
      day: (d: string) => up(day.format(parseDay(d))), short: (d: string) => short.format(parseDay(d)), month: (d: string) => up(month.format(parseDay(d))), weekday: (d: string) => up(weekday.format(parseDay(d))),
    };
  }, [lang]);
}
