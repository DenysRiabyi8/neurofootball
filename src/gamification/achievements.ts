import { mondayOf } from '@/aerobic/core/days';
import { exercisesOf } from '@/config/exercises';
import type { ReactiveExerciseId, ReactiveTrainingSession } from '@/reactive/core/types';
import { SCENARIO_IDS, type ScenarioId, type SimulationSession } from '@/solo/core/types';
import { EXERCISE_IDS, type AchievementId, type ExerciseResult } from '@/types';
import { longestStreak } from './streak';

export interface AchievementProgress { id: AchievementId; have: number; need: number }

/** Progress is computed from history alone, so it stays correct after an import. */
export function achievementProgress(results: ExerciseResult[], reactive: ReactiveTrainingSession[] = [], solo: SimulationSession[] = []): AchievementProgress[] {
  const n = results.length;
  const sessions = new Set(results.map((r) => r.sessionId)).size;
  const scanning = new Set(exercisesOf('scanning').map((e) => e.id));
  const good = (r: ExerciseResult) => r.accuracy !== null && r.accuracy >= 90;
  const scanningDone = new Set(results.filter((r) => scanning.has(r.exerciseId) && r.level >= 3 && good(r)).map((r) => r.exerciseId)).size;
  const quick = results.some((r) => r.rtMedian !== undefined && r.rtMedian < 450 && r.accuracy !== null && r.accuracy >= 90 && r.tasks >= 10);
  const perfect = results.some((r) => r.accuracy === 100 && r.source === 'measured' && r.tasks >= 4);
  const focus = Math.max(0, ...minutesPerSession(results));
  const streak = longestStreak([...results.map((r) => r.finishedAt), ...reactive.map((s) => s.at), ...solo.map((s) => s.at)]);
  const list: [AchievementId, number, number][] = [
    ['first-training', n, 1],
    ['perfect-round', +perfect, 1],
    ['quick-thinker', +quick, 1],
    ['focus-master', Math.floor(focus), 20],
    ['scanning-master', scanningDone, scanning.size],
    ['level-five', results.some((r) => r.level === 5 && r.accuracy !== null && r.accuracy >= 80) ? 1 : 0, 1],
    ['all-exercises', new Set(results.map((r) => r.exerciseId)).size, EXERCISE_IDS.length],
    ['streak-3', streak, 3],
    ['streak-7', streak, 7],
    ['streak-30', streak, 30],
    ['sessions-10', sessions, 10],
    ['sessions-50', sessions, 50],
    ['sessions-100', sessions, 100],
    ...reactiveProgress(reactive),
    ...soloProgress(solo),
  ];
  return list.map(([id, have, need]) => ({ id, have: Math.min(have, need), need }));
}

/** Only finished work and accuracy count here. Speed and own ratings bring nothing. */
function reactiveProgress(sessions: ReactiveTrainingSession[]): [AchievementId, number, number][] {
  const items = sessions.flatMap((s) => s.items);
  const exact = (id: ReactiveExerciseId, level: number, accuracy: number) => +items.some((i) => i.exercise === id && i.level >= level && i.metrics !== null && i.metrics.trials >= 20 && i.metrics.accuracy >= accuracy);
  const rounds = (id: ReactiveExerciseId, level = 1) => items.filter((i) => i.exercise === id && i.level >= level).reduce((n, i) => n + i.rounds.length, 0);
  return [
    ['rfi-first', sessions.length, 1],
    ['rfi-dynamic', new Set(items.map((i) => i.exercise)).size, 5],
    ['rfi-space', rounds('dynamic-space'), 15],
    ['rfi-switcher', exact('decision-override', 3, 85), 1],
    ['rfi-focus', exact('priority-reaction', 3, 90), 1],
    ['rfi-rules', exact('rule-shift', 4, 90), 1],
    ['rfi-chaos', rounds('chaos-football', 3), 10],
    ['rfi-consistency', new Set(sessions.map((s) => mondayOf(s.day))).size, 4],
  ];
}

/** Only finished rounds and the level count. Own ratings bring nothing, so there is no reason to embellish them. */
function soloProgress(sessions: SimulationSession[]): [AchievementId, number, number][] {
  const items = sessions.flatMap((s) => s.items);
  const rounds = (id: ScenarioId, level: number) => items.filter((i) => i.scenario === id && i.level >= level).reduce((n, i) => n + i.rounds.length, 0);
  return [
    ['sfs-press', rounds('pressure-escape', 2), 12],
    ['sfs-tempo', rounds('tempo-control', 2), 12],
    ['sfs-possession', rounds('protect-progress', 2), 12],
    ['sfs-opportunity', rounds('opportunity-window', 2), 12],
    ['sfs-tactical', rounds('risk-reward', 2), 12],
    ['sfs-transition', rounds('transition-play', 2), 12],
    ['sfs-flow', rounds('game-flow', 3), 15],
    ['sfs-complete', SCENARIO_IDS.filter((id) => rounds(id, 3) >= 4).length, SCENARIO_IDS.length],
  ];
}

function minutesPerSession(results: ExerciseResult[]) {
  const by = new Map<string, number>();
  for (const r of results) by.set(r.sessionId, (by.get(r.sessionId) ?? 0) + r.durationMs / 60_000);
  return [...by.values()];
}
