import type { UserPreferences, UserProfile } from '@/types';

export const DEFAULT_PREFS: UserPreferences = {
  id: 'me',
  lang: 'uk',
  theme: 'system',
  volume: 0.8,
  sounds: true,
  speech: true,
  overMute: true,
  sessionMinutes: 10,
  colorActions: { green: 'dribble', red: 'stop', blue: 'feint', yellow: 'turn', violet: 'switchFoot', orange: 'accelerate' },
  customActions: [],
  enabledActions: ['feint', 'turn', 'accelerate', 'stop'],
  trackingSpeed: 1,
};

export const defaultProfile = (): UserProfile => ({ id: 'me', name: '', age: null, position: 'none', skill: 'amateur', createdAt: Date.now() });
