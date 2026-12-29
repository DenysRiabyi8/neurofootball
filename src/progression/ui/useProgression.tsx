import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';
import { useLocation } from 'wouter';
import { db } from '@/database/db';
import { useData } from '@/hooks/useData';
import { EXERCISES } from '@/strength/core/exercises';
import { useS } from '@/strength/ui/useStrength';
import { dayKey } from '@/utils/date';
import { buildPlan, type Input, type Plan } from '../core/engine';
import type { Track } from '../core/types';
import { loadRaw, type Raw, syncAgenda, toInput } from '../service';
import { en } from '../text/en';
import { uk } from '../text/uk';

export interface ProgressionData {
  input: Input;
  raw: Raw;
  plan: Plan;
  today: string;
  hold: boolean;
  /** Health questions were answered in one of the sections. */
  cleared: boolean;
}
const Context = createContext<ProgressionData | null>(null);

export function ProgressionProvider({ children }: { children: ReactNode }) {
  const raw = useLiveQuery(() => loadRaw(db), []);
  const { profile: user } = useData();
  const today = dayKey();
  const value = useMemo<ProgressionData | null>(() => {
    if (!raw) return null;
    const input = toInput(raw, Date.now(), !!user.age && user.age < 18);
    const { hold } = raw.calendar;
    return { input, raw, plan: buildPlan(input), today, hold, cleared: (!!raw.calendar.updatedAt || !!raw.strProfile?.updatedAt || !!raw.settings) && !hold };
  }, [raw, user.age, today]);
  useEffect(() => {
    if (raw) syncAgenda(db).catch(console.error);
  }, [raw, today]);
  return value && <Context value={value}>{children}</Context>;
}
export function useProgression() {
  const d = useContext(Context);
  if (!d) throw new Error('useProgression outside ProgressionProvider');
  return d;
}
export const useP = () => (useData().prefs.lang === 'en' ? en : uk);

/** One step back, or the plan when the page was opened by its address. */
export function useBack() {
  const [, go] = useLocation();
  return () => (history.length > 1 ? history.back() : go('/progression'));
}

/** Name of a track in the language of the interface. */
export function useNames() {
  const s = useS();
  const p = useP();
  return (t: Track | undefined) => (!t ? p.deleted : t.kind === 'aerobic' ? p.activities[t.activity] : t.exerciseId ? s.exercises[t.exerciseId].name : t.name);
}
/** Exercises with a load that can be counted in kilograms. */
export const LOADED = (Object.keys(EXERCISES) as (keyof typeof EXERCISES)[]).filter((id) => EXERCISES[id].load !== 'none' && !EXERCISES[id].jump);
