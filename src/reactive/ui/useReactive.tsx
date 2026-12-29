import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { AerobicProfile, PlannedSession } from '@/aerobic/core/types';
import { db } from '@/database/db';
import { useData } from '@/hooks/useData';
import { emptyCalendar } from '@/strength/calendar';
import type { PlannedStrength } from '@/strength/core/types';
import { dayKey } from '@/utils/date';
import { cycleDone } from '../calendar';
import { actionBook, isActionId, parts } from '../core/actions';
import { defaultReactiveProfile } from '../core/defaults';
import { dayLoad, type LoadAdvice } from '../core/load';
import { type Row, rowsOf } from '../core/stats';
import type { Answer, CycleSession, ReactiveAction, ReactiveAssessmentResult, ReactiveCycle, ReactiveProfile, ReactiveTrainingProgram } from '../core/types';
import { en } from '../text/en';
import { uk } from '../text/uk';

export interface ReactiveData {
  profile: ReactiveProfile;
  /** The calibration was saved at least once. */
  ready: boolean;
  /** Oldest first. */
  rows: Row[];
  /** Newest first. */
  tests: ReactiveAssessmentResult[];
  programs: ReactiveTrainingProgram[];
  cycle: ReactiveCycle | null;
  done: Set<string>;
  calendar: AerobicProfile;
  runs: PlannedSession[];
  lifts: PlannedStrength[];
  load: LoadAdvice;
  book: Map<string, ReactiveAction>;
  today: string;
}
const Context = createContext<ReactiveData | null>(null);

const load = async () => {
  const [profile, sessions, tests, programs, cycles, calendar, aeroPlans, strPlans, aeroLogs, strLogs, loadLogs] = await Promise.all([
    db.rfiProfile.get('me'), db.rfiSessions.orderBy('at').toArray(), db.rfiTests.orderBy('at').reverse().toArray(), db.rfiPrograms.orderBy('createdAt').reverse().toArray(), db.rfiCycles.toArray(),
    db.aeroProfile.get('me'), db.aeroPlans.toArray(), db.strPlans.toArray(), db.aeroLogs.toArray(), db.strLogs.toArray(),
    db.pgLogs.toArray(),
  ]);
  return { profile, sessions, tests, programs, cycle: cycles.find((c) => c.active) ?? null, calendar: calendar ?? emptyCalendar(), aeroPlans, strPlans, aeroLogs, strLogs: [...strLogs, ...loadLogs] };
};

export function ReactiveProvider({ children }: { children: ReactNode }) {
  const raw = useLiveQuery(load, []);
  const today = dayKey();
  const value = useMemo<ReactiveData | null>(() => {
    if (!raw) return null;
    const profile = raw.profile ?? defaultReactiveProfile();
    return {
      profile, ready: profile.updatedAt > 0, rows: rowsOf(raw.sessions), tests: raw.tests, programs: raw.programs, cycle: raw.cycle, calendar: raw.calendar, today,
      done: raw.cycle ? cycleDone(raw.cycle, raw.sessions, raw.tests) : new Set(),
      runs: raw.aeroPlans.find((p) => p.active)?.sessions ?? [], lifts: raw.strPlans.find((p) => p.active)?.sessions ?? [],
      load: dayLoad({ ...raw, day: today, season: profile.season }), book: actionBook(profile.ownActions),
    };
  }, [raw, today]);
  return value && <Context value={value}>{children}</Context>;
}
export function useReactive() {
  const d = useContext(Context);
  if (!d) throw new Error('useReactive outside ReactiveProvider');
  return d;
}
export const useR = () => (useData().prefs.lang === 'en' ? en : uk);

export function useActionName() {
  const r = useR();
  const { profile } = useReactive();
  return (id: string) => (isActionId(id) ? r.actions[id].name : profile.ownActions.find((a) => a.id === id)?.name ?? id);
}
export function useAnswerText() {
  const r = useR();
  const name = useActionName();
  return (a: Answer) => {
    const p = parts(a);
    return [p.dir && r.dirs[p.dir], p.action && name(p.action), p.foot && r.foot[p.foot], p.word && r.words[p.word]].filter(Boolean).join(' + ');
  };
}
export const nextInCycle = ({ cycle, done, today }: Pick<ReactiveData, 'cycle' | 'done' | 'today'>): CycleSession | null => cycle?.sessions.find((s) => s.day >= today && !done.has(s.id)) ?? null;
