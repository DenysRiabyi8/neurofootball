import { defaultSettings } from '@/config/exercises';
import type { ExerciseId, ExerciseSettings } from '@/types';

const key = (id: ExerciseId) => `nf:settings:${id}`;

/** Last settings of every exercise, so the next start takes one tap. */
export function rememberSettings(id: ExerciseId, s: ExerciseSettings) {
  try {
    localStorage.setItem(key(id), JSON.stringify(s));
  } catch {
    // Private mode without storage: defaults are used next time
  }
}

export function lastSettings(id: ExerciseId): ExerciseSettings | null {
  try {
    const raw = localStorage.getItem(key(id));
    return raw ? { ...defaultSettings(id), ...(JSON.parse(raw) as Partial<ExerciseSettings>) } : null;
  } catch {
    return null;
  }
}
