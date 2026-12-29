import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { AerobicProfile } from '@/aerobic/core/types';
import { db } from '@/database/db';
import { useData } from '@/hooks/useData';
import { ACTIONS, isActionId } from '@/reactive/core/actions';
import type { LoadAdvice } from '@/reactive/core/load';
import { useR } from '@/reactive/ui/useReactive';
import { emptyCalendar } from '@/strength/calendar';
import { dayKey } from '@/utils/date';
import { cycleDone, soloLoad } from '../calendar';
import { defaultSoloProfile } from '../core/defaults';
import { type Row, rowsOf } from '../core/stats';
import type { CycleSession, SoloCycle, SoloFootballAssessmentResult, SoloFootballProgram, SoloProfile } from '../core/types';
import { en } from '../text/en';
import { uk } from '../text/uk';

export interface SoloData {
  profile: SoloProfile;
  /** The space was saved at least once. */
  ready: boolean;
  /** Oldest first. */
  rows: Row[];
  /** Newest first. */
  tests: SoloFootballAssessmentResult[];
  programs: SoloFootballProgram[];
  cycle: SoloCycle | null;
  done: Set<string>;
  calendar: AerobicProfile;
  /** Days taken by the other modules. */
  others: { running: Set<string>; strength: Set<string>; reactive: Set<string> };
  load: LoadAdvice;
  /** Mean level with the ball in Reactive Football, if it was trained. */
  reactiveLevel: number | null;
  today: string;
}
const Context = createContext<SoloData | null>(null);

const load = async () => {
  const [profile, solo, tests, programs, cycles, calendar, aeroPlans, strPlans, aeroLogs, strLogs, reactive, sessions, reactiveCycles, me, loadLogs] = await Promise.all([
    db.sfsProfile.get('me'), db.sfsSessions.orderBy('at').toArray(), db.sfsTests.orderBy('at').reverse().toArray(), db.sfsPrograms.orderBy('createdAt').reverse().toArray(), db.sfsCycles.toArray(),
    db.aeroProfile.get('me'), db.aeroPlans.toArray(), db.strPlans.toArray(), db.aeroLogs.toArray(), db.strLogs.toArray(), db.rfiProfile.get('me'), db.rfiSessions.toArray(), db.rfiCycles.toArray(), db.profile.get('me'),
    db.pgLogs.toArray(),
  ]);
  return { profile: profile ?? defaultSoloProfile(reactive, me?.position), solo, tests, programs, cycle: cycles.find((c) => c.active) ?? null, calendar: calendar ?? emptyCalendar(), aeroPlans, strPlans, aeroLogs, strLogs: [...strLogs, ...loadLogs], reactive, sessions, reactiveCycle: reactiveCycles.find((c) => c.active) };
};
const daysOf = (list: { day: string }[] = []) => new Set(list.map((s) => s.day));

export function SoloProvider({ children }: { children: ReactNode }) {
  const raw = useLiveQuery(load, []);
  const today = dayKey();
  const value = useMemo<SoloData | null>(() => {
    if (!raw) return null;
    const { profile } = raw;
    const ball = raw.reactive && raw.sessions.some((s) => s.mode === 'ball') ? Object.values(raw.reactive.levels.ball).map((s) => s.level) : [];
    return {
      profile, ready: profile.updatedAt > 0, rows: rowsOf(raw.solo), tests: raw.tests, programs: raw.programs, cycle: raw.cycle, calendar: raw.calendar, today,
      done: raw.cycle ? cycleDone(raw.cycle, raw.solo, raw.tests) : new Set(),
      others: { running: daysOf(raw.aeroPlans.find((p) => p.active)?.sessions), strength: daysOf(raw.strPlans.find((p) => p.active)?.sessions), reactive: daysOf(raw.reactiveCycle?.sessions) },
      load: soloLoad({ ...raw, day: today, season: profile.season }),
      reactiveLevel: ball.length ? Math.round((ball.reduce<number>((a, b) => a + b, 0) / ball.length) * 10) / 10 : null,
    };
  }, [raw, today]);
  return value && <Context value={value}>{children}</Context>;
}
export function useSolo() {
  const d = useContext(Context);
  if (!d) throw new Error('useSolo outside SoloProvider');
  return d;
}
export const useS = () => (useData().prefs.lang === 'en' ? en : uk);

export const TECHNIQUES = ['weak-foot', ...Object.values(ACTIONS).filter((a) => a.combo).map((a) => a.id)];
export function useTechnique() {
  const s = useS();
  const r = useR();
  return (id: string) => (id === 'weak-foot' ? s.weakFoot : isActionId(id) ? r.actions[id].name : id);
}
export const nextInCycle = ({ cycle, done, today }: Pick<SoloData, 'cycle' | 'done' | 'today'>): CycleSession | null => cycle?.sessions.find((s) => s.day >= today && !done.has(s.id)) ?? null;
export function useWhy() {
  const r = useR();
  const { load: day } = useSolo();
  return day.reasons.filter((x) => x !== 'team' && x !== 'inSeason' && x !== 'offSeason').map((x) => r.loadReasons[x]).join(', ');
}
