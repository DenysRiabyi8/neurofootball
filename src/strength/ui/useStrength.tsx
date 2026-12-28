import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, useContext, useMemo } from 'react';
import type { AerobicLog, AerobicProfile, PlannedSession } from '@/aerobic/core/types';
import { db } from '@/database/db';
import { useData } from '@/hooks/useData';
import { dayKey } from '@/utils/date';
import { emptyCalendar } from '../calendar';
import { afterBreak, breakCut } from '../core/adapt';
import { buildSession } from '../core/program';
import { strengthDone } from '../core/stats';
import type { Phase, PlannedStrength, StrengthDraft, StrengthLog, StrengthPlan, StrengthProfile, StrengthTest, Template } from '../core/types';
import { defaultStrengthProfile } from '../service';
import { en } from '../text/en';
import { uk } from '../text/uk';

export interface StrengthData {
  profile: StrengthProfile;
  ready: boolean;
  /** Matches, team days and the health pause, shared with running. */
  calendar: AerobicProfile;
  /** Health questions were answered in one of the two sections. */
  cleared: boolean;
  runs: PlannedSession[];
  otherLogs: AerobicLog[];
  /** Newest first. */
  tests: StrengthTest[];
  logs: StrengthLog[];
  plan: StrengthPlan | null;
  done: Set<string>;
  draft: StrengthDraft | null;
  today: string;
}
const Context = createContext<StrengthData | null>(null);

const load = async () => {
  const [profile, tests, logs, plans, draft, calendar, running, otherLogs] = await Promise.all([
    db.strProfile.get('me'), db.strTests.orderBy('at').reverse().toArray(), db.strLogs.orderBy('at').reverse().toArray(), db.strPlans.toArray(), db.strDraft.get('me'), db.aeroProfile.get('me'), db.aeroPlans.toArray(), db.aeroLogs.toArray(),
  ]);
  return { profile, tests, logs, plan: plans.find((p) => p.active) ?? null, draft: draft ?? null, calendar, runs: running.find((p) => p.active)?.sessions ?? [], otherLogs };
};

export function StrengthProvider({ children }: { children: ReactNode }) {
  const raw = useLiveQuery(load, []);
  const { profile: user } = useData();
  const today = dayKey();
  const value = useMemo<StrengthData | null>(() => {
    if (!raw) return null;
    const ready = !!raw.profile?.updatedAt;
    const base = raw.profile ?? { ...defaultStrengthProfile(), youth: !!user.age && user.age < 18 };
    return { ...raw, profile: base, ready, calendar: raw.calendar ?? emptyCalendar(), cleared: (ready || !!raw.calendar?.updatedAt) && !raw.calendar?.hold, done: raw.plan ? strengthDone(raw.plan, raw.logs, raw.tests) : new Set(), today };
  }, [raw, user.age, today]);
  return value && <Context value={value}>{children}</Context>;
}
export function useStrength() {
  const d = useContext(Context);
  if (!d) throw new Error('useStrength outside StrengthProvider');
  return d;
}
export const useS = () => (useData().prefs.lang === 'en' ? en : uk);

/** Builds a session from the profile as it is today, a long break included. */
export function useBuilder() {
  const { profile, logs, today } = useStrength();
  const cut = breakCut(logs[0]?.day ?? null, today);
  const p = { ...profile, lifts: afterBreak(profile.lifts, cut) };
  return { broke: cut < 1, build: (s: { template: Template; phase: Phase; light: boolean; noEccentric: boolean }, today_?: { light: boolean; cut: number }) => buildSession(s.template, s.phase, p, { light: s.light || profile.easyNext || !!today_?.light, noEccentric: s.noEccentric, cut: today_?.cut }) };
}
export const nextStrength = ({ plan, done, today }: Pick<StrengthData, 'plan' | 'done' | 'today'>): PlannedStrength | null => plan?.sessions.find((s) => s.day >= today && !done.has(s.id)) ?? null;
