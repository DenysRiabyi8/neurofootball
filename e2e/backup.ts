import { EXERCISE_IDS } from '../src/types';

const DAY = 86_400_000;

/** A backup file with test history: 21 days, all exercises. */
export function backupFile(now = Date.now()) {
  const results = Array.from({ length: 24 }, (_, i) => {
    const exerciseId = EXERCISE_IDS[i % 15]!;
    const reaction = ['reaction-touch', 'go-no-go', 'choice-reaction'].includes(exerciseId);
    const accuracy = 70 + ((i * 7) % 31);
    return {
      id: `r${i}`, sessionId: `s${Math.floor(i / 3)}`, exerciseId, level: (i % 3) + 1,
      settings: { level: (i % 3) + 1, amount: 60, rounds: 1, restSec: 30, speed: 1, mode: 'touch', hint: true },
      tasks: 20, correct: Math.round(accuracy / 5), errors: 20 - Math.round(accuracy / 5), missed: 0, falseTaps: 0, commissions: 0, omissions: 0,
      accuracy, source: 'measured', roundAccuracies: [accuracy], durationMs: 60_000 + i * 4000, xp: 60,
      ...(reaction ? { rtMedian: 420 - i * 3, rtMean: 440 - i * 3, rtBest: 330 } : {}),
      finishedAt: now - Math.floor((23 - i) * 0.9) * DAY - 60_000,
    };
  });
  return {
    app: 'neurofootball', version: 1, exportedAt: new Date(now).toISOString(),
    data: {
      profile: [{ id: 'me', name: 'Максим', age: 19, position: 'midfielder', skill: 'amateur', createdAt: now }],
      prefs: [], results, sessions: [], programs: [], achievements: [{ id: 'first-training', unlockedAt: now }], challenges: [],
    },
  };
}
export const asFile = (data: unknown) => ({ name: 'backup.json', mimeType: 'application/json', buffer: Buffer.from(typeof data === 'string' ? data : JSON.stringify(data)) });
