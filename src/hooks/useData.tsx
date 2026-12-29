import { useLiveQuery } from 'dexie-react-hooks';
import { createContext, type ReactNode, useContext, useEffect, useMemo } from 'react';
import { DEFAULT_PREFS, defaultProfile } from '@/config/defaults';
import { db } from '@/database/db';
import { en } from '@/locales/en';
import { type Dict, uk } from '@/locales/uk';
import type { ReactiveTrainingSession } from '@/reactive/core/types';
import type { SimulationSession } from '@/solo/core/types';
import { sound } from '@/services/sound';
import { speech } from '@/services/speech';
import type { Achievement, DailyChallenge, ExerciseResult, TrainingProgram, UserPreferences, UserProfile } from '@/types';

export interface AppData {
  profile: UserProfile;
  isNew: boolean;
  prefs: UserPreferences;
  /** Newest first. */
  results: ExerciseResult[];
  programs: TrainingProgram[];
  /** Reactive trainings, newest first. They share XP, the streak and achievements. */
  reactive: ReactiveTrainingSession[];
  /** Simulator trainings, newest first. */
  solo: SimulationSession[];
  achievements: Achievement[];
  challenges: DailyChallenge[];
}

const DataContext = createContext<AppData | null>(null);

async function load(): Promise<AppData> {
  const [profile, prefs, results, programs, achievements, challenges, reactive, solo] = await Promise.all([
    db.profile.get('me'), db.prefs.get('me'), db.results.orderBy('finishedAt').reverse().toArray(),
    db.programs.orderBy('createdAt').reverse().toArray(), db.achievements.toArray(), db.challenges.toArray(), db.rfiSessions.orderBy('at').reverse().toArray(), db.sfsSessions.orderBy('at').reverse().toArray(),
  ]);
  return { profile: profile ?? defaultProfile(), isNew: !profile, prefs: { ...DEFAULT_PREFS, ...prefs }, results, programs, achievements, challenges, reactive, solo };
}

export function DataProvider({ children, fallback }: { children: ReactNode; fallback: ReactNode }) {
  const data = useLiveQuery(load, []);
  const prefs = data?.prefs;

  useEffect(() => {
    if (!prefs) return;
    sound.enabled = prefs.sounds;
    sound.volume = prefs.volume;
    sound.overMute = prefs.overMute;
    speech.enabled = prefs.speech;
    speech.volume = prefs.volume;
    speech.lang = prefs.lang;
    document.documentElement.lang = prefs.lang;
  }, [prefs]);

  const theme = prefs?.theme;
  useEffect(() => {
    if (!theme) return;
    const media = matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = theme === 'dark' || (theme === 'system' && media.matches);
      document.documentElement.dataset.theme = dark ? 'dark' : 'light';
      document.querySelector('meta[name=theme-color]')?.setAttribute('content', dark ? '#151622' : '#ffffff');
      try {
        // Read by the inline script in index.html before the first paint
        localStorage.setItem('nf:theme', theme);
      } catch {
        // The theme is still applied for this visit
      }
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [theme]);

  return data ? <DataContext value={data}>{children}</DataContext> : fallback;
}

export function useData() {
  const d = useContext(DataContext);
  if (!d) throw new Error('useData outside DataProvider');
  return d;
}

export const useT = (): Dict => (useData().prefs.lang === 'en' ? en : uk);

/** Names of built-in and custom actions. */
export function useActionLabel() {
  const { prefs } = useData();
  const t = useT();
  return useMemo(() => {
    const own = new Map(prefs.customActions.map((a) => [a.id, a.label]));
    return (id: string) => {
      if (id === 'GO') return t.go;
      if (id === 'NOGO') return t.noGo;
      return own.get(id) ?? (t.actions as Record<string, string>)[id] ?? id;
    };
  }, [prefs.customActions, t]);
}

export const savePrefs = (patch: Partial<UserPreferences>) =>
  db.transaction('rw', db.prefs, async () => {
    const old = await db.prefs.get('me');
    await db.prefs.put({ ...DEFAULT_PREFS, ...old, ...patch });
  });

export const saveProfile = (patch: Partial<UserProfile>) =>
  db.transaction('rw', db.profile, async () => {
    const old = await db.profile.get('me');
    await db.profile.put({ ...(old ?? defaultProfile()), ...patch });
  });
