import { describe, expect, it } from 'vitest';
import { recommend } from '@/analytics/adaptive';
import { abilityScores, daily, isNewBest, moduleProgress, personalBests, reachedLevel } from '@/analytics/stats';
import { dailyProgram, programSeconds, PROGRAMS } from '@/config/programs';
import { summarise } from '@/engine/scoring';
import { createProblem } from '@/exercises/ball-math';
import { achievementProgress } from '@/gamification/achievements';
import { challengeFor } from '@/gamification/challenge';
import { currentStreak, longestStreak } from '@/gamification/streak';
import { playerLevel, xpFor } from '@/gamification/xp';
import { en } from '@/locales/en';
import { levelText } from '@/locales/levels';
import { uk } from '@/locales/uk';
import { EXERCISE_IDS, LEVELS, type TrialResult } from '@/types';
import { addDays } from '@/utils/date';
import { seeded } from '@/utils/rng';
import { evaluate } from './harness';
import { result } from './factory';

const trial = (kind: TrialResult['kind'], rt?: number): TrialResult => ({ kind, rt, score: kind === 'correct' || kind === 'rejected' ? 1 : 0, max: kind === 'falseTap' ? 0 : 1 });
const round = (trials: TrialResult[]) => ({ trials, signals: 0, source: 'measured' as const, durationMs: 30_000 });
const now = new Date(2026, 5, 15, 12).getTime();

describe('math generator', () => {
  it.each(['add10', 'addSub20', 'mulSub', 'twoOps', 'mixed'] as const)('%s: the answer is right, whole and not negative', (ops) => {
    const r = seeded(5);
    for (let i = 0; i < 2000; i++) {
      const p = createProblem(r, ops);
      expect(p.answer, p.text).toBe(evaluate(p.text));
      expect(Number.isInteger(p.answer) && p.answer >= 0 && p.answer <= 999, p.text).toBe(true);
    }
  });
});

describe('scoring', () => {
  it('counts accuracy, misses, false taps and reaction time', () => {
    const s = summarise([round([trial('correct', 300), trial('correct', 500), trial('correct', 340), trial('missed'), trial('wrong'), trial('falseTap')])]);
    expect(s).toMatchObject({ accuracy: 50, correct: 3, errors: 1, missed: 1, falseTaps: 1, rtMedian: 340, rtMean: 380, rtBest: 300, tasks: 5 });
  });
  it('ignores impossible reaction times', () => expect(summarise([round([trial('correct', 40), trial('correct', 300)])]).rtBest).toBe(300));
  it('has no accuracy without scored tasks', () => expect(summarise([{ ...round([]), source: 'none', signals: 12 }])).toMatchObject({ accuracy: null, tasks: 12, roundAccuracies: [] }));
});

describe('adaptive difficulty', () => {
  const advice = (rounds: number[], over = {}) => recommend(result({ level: 3, roundAccuracies: rounds, accuracy: rounds.at(-1)!, ...over }), [])?.advice;
  it.each([[[95, 92, 90], 'up'], [[95, 92], 'keep'], [[85, 82, 88], 'keep'], [[70, 72, 66], 'repeat'], [[50, 60, 40], 'down']] as const)('%j → %s', (r, a) => expect(advice([...r])).toBe(a));
  it('uses rounds of earlier trainings on the same level only', () => {
    const old = (id: string, level: 2 | 3) => result({ id, level, roundAccuracies: [95], finishedAt: now - 1000 });
    const cur = result({ id: 'c', level: 3, roundAccuracies: [95], finishedAt: now });
    expect(recommend(cur, [old('a', 3), old('b', 3)])?.advice).toBe('up');
    expect(recommend(cur, [old('a', 2), old('b', 2)])?.advice).toBe('keep');
  });
  it('never goes below level 1 or above level 5', () => {
    expect(advice([10, 10, 10], { level: 1 })).toBe('repeat');
    expect(recommend(result({ level: 5, roundAccuracies: [99, 99, 99] }), [])).toMatchObject({ advice: 'keep', level: 5 });
  });
  it('asks for speed when the answers are right but slow', () => {
    const slow = { exerciseId: 'reaction-touch' as const, rtMedian: 5000 };
    expect(advice([95, 95, 95], slow)).toBe('faster');
    expect(advice([95, 95, 95], { ...slow, rtMedian: 150 })).toBe('up');
  });
  it('gives no advice without a score', () => expect(recommend(result({ accuracy: null, roundAccuracies: [] }), [])).toBeNull());
});

describe('XP, levels, streaks', () => {
  it('rewards accuracy and difficulty, not rushing', () => {
    const xp = (accuracy: number | null, level: 1 | 5 = 1) => xpFor({ accuracy, durationMs: 60_000, level });
    expect(xp(100)).toBeGreaterThan(xp(60));
    expect(xp(100, 5)).toBeGreaterThan(xp(100));
    expect(xp(10)).toBe(xp(null));
  });
  it('turns XP into levels', () => {
    expect(playerLevel(0)).toMatchObject({ level: 1, into: 0, need: 300 });
    expect(playerLevel(299).level).toBe(1);
    expect(playerLevel(300)).toMatchObject({ level: 2, into: 0 });
  });
  it('counts days in a row across a clock change', () => {
    const start = new Date(2026, 2, 26, 23, 30).getTime();
    const days = Array.from({ length: 6 }, (_, i) => addDays(start, i));
    expect(longestStreak(days)).toBe(6);
    expect(currentStreak(days, addDays(start, 6))).toBe(6);
    expect(currentStreak(days, addDays(start, 7))).toBe(0);
  });
  it('unlocks achievements from history', () => {
    const got = achievementProgress(EXERCISE_IDS.map((exerciseId, i) => result({ id: `${i}`, exerciseId, accuracy: 100 }))).filter((a) => a.have >= a.need).map((a) => a.id);
    expect(got).toEqual(expect.arrayContaining(['first-training', 'perfect-round', 'all-exercises']));
    expect(got).not.toContain('streak-3');
  });
  it('gives the same challenge for the same day', () => expect(challengeFor('2026-06-15')).toEqual(challengeFor('2026-06-15')));
});

describe('statistics', () => {
  it('finds records and does not call the first result a record', () => {
    const a = result({ id: 'a', accuracy: 80, finishedAt: now - 5 });
    const b = result({ id: 'b', accuracy: 90, finishedAt: now });
    expect(isNewBest(a, [])).toBe(false);
    expect(isNewBest(b, [a])).toBe(true);
    expect(isNewBest({ ...a, id: 'c', finishedAt: now + 1 }, [a, b])).toBe(false);
    expect(personalBests([a, b])[0]!.resultId).toBe('b');
  });
  it('leaves days without training empty instead of inventing values', () => {
    const p = daily([result({ accuracy: 80, finishedAt: now })], 7, now);
    expect(p).toHaveLength(7);
    expect(p[6]).toMatchObject({ accuracy: 80 });
    expect(p[0]).toMatchObject({ accuracy: null, reaction: null, minutes: 0 });
  });
  it('keeps scores between 0 and 100', () => {
    const all = EXERCISE_IDS.map((exerciseId, i) => result({ id: `${i}`, exerciseId, level: 5, accuracy: 100 }));
    for (const a of abilityScores(all)) expect(a.score).toBe(100);
    expect(moduleProgress(all, 'scanning')).toBe(100);
    expect(reachedLevel(all, 'ball-math').level).toBe(5);
    expect(reachedLevel([], 'ball-math')).toEqual({ tried: false, level: 0 });
  });
});

describe('content', () => {
  it('has the same keys in both languages', () => {
    const keys = (o: object, at = ''): string[] => Object.entries(o).flatMap(([k, v]) => (v && typeof v === 'object' ? keys(v, `${at}${k}.`) : [`${at}${k}`]));
    const strip = (xs: string[]) => xs.filter((k) => !/\.(steps|mistakes)\.\d+$/.test(k)).sort();
    expect(strip(keys(en))).toEqual(strip(keys(uk)));
  });
  it('describes every level in both languages', () => {
    for (const id of EXERCISE_IDS) for (const l of LEVELS) for (const lang of ['uk', 'en'] as const) expect(levelText(id, l, lang).length).toBeGreaterThan(5);
  });
  it('has 9 programs, and the daily one matches the chosen length', () => {
    expect(PROGRAMS).toHaveLength(9);
    for (const m of [5, 10, 15, 20] as const) {
      const minutes = programSeconds(dailyProgram(m)) / 60;
      expect(Math.abs(minutes - m) / m, `${m}: ${minutes.toFixed(1)}`).toBeLessThan(0.1);
    }
  });
});
