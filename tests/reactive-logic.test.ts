import 'fake-indexeddb/auto';
import Dexie from 'dexie';
import { beforeEach, describe, expect, it } from 'vitest';
import { shiftDay, weekdayOf } from '@/aerobic/core/days';
import { saveCalendar, toggleMatch } from '@/aerobic/service';
import { exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { achievementProgress } from '@/gamification/achievements';
import { challengeFor } from '@/gamification/challenge';
import { ASSESSMENT_BLOCKS, type AssessmentBlockId, type Level, LEVELS, type LevelState, REACTIVE_IDS, type ReactiveRoundResult, type ScreenMetrics } from '@/reactive/core/types';
import { ballTestItems, levelsFromBall, levelsFromScreen } from '@/reactive/core/assessment';
import { buildCycle } from '@/reactive/core/cycle';
import { defaultReactiveProfile, everyExercise } from '@/reactive/core/defaults';
import { defaultReactiveSettings, resolveProfile } from '@/reactive/core/levels';
import { dayLoad } from '@/reactive/core/load';
import { decide, type DecideInput, stepDown, stepUp } from '@/reactive/core/progression';
import { buildSession, exercisesFor, planSeconds, READY, READY_IDS, REST_BETWEEN } from '@/reactive/core/programs';
import { emptyCounts, mergeMetrics, summariseTrials } from '@/reactive/core/scoring';
import { SOURCES } from '@/reactive/core/sources';
import { abilityProfile, nextTraining, personalBests, rowsOf } from '@/reactive/core/stats';
import { GOALS, type TrialRecord } from '@/reactive/core/types';
import { applyLevels, createCycle, duplicateReactiveProgram, type FinishedSession, getProfile, saveBallTest, saveReactiveProgram, saveReactiveProfile, saveReactiveSession, saveScreenTest, setLevel } from '@/reactive/service';
import { emptyCalendar } from '@/strength/calendar';

const trial = (x: Partial<TrialRecord> = {}): TrialRecord => ({ kind: 'go', correct: true, rt: 500, missed: false, commission: false, changeError: false, before: false, switched: false, conflict: null, ...x });
const screen = (accuracy: number, rt = 500, trials = 20): ScreenMetrics => {
  const right = Math.round((accuracy / 100) * trials);
  return summariseTrials(Array.from({ length: trials }, (_, i) => (i < right ? trial({ rt }) : trial({ correct: false, rt: null }))));
};
const round = (metrics: ScreenMetrics | null, self?: ReactiveRoundResult['self'], ms = 60_000): ReactiveRoundResult => ({ seed: 1, ms, counts: { ...emptyCounts(), tasks: 20 }, metrics, ...(self && { self }) });

describe('scoring', () => {
  it('counts every kind of mistake apart', () => {
    const m = summariseTrials([
      trial(), trial({ rt: 700 }), trial({ correct: false, rt: null }), trial({ correct: false, missed: true, rt: null }),
      trial({ kind: 'nogo', rt: null }), trial({ kind: 'nogo', correct: false, commission: true, rt: null }),
      trial({ kind: 'change', correct: false, changeError: true, rt: null }), trial({ kind: 'stop', correct: false, changeError: true, rt: null }), trial({ kind: 'stop', before: true, rt: null }),
    ]);
    expect(m).toMatchObject({ trials: 8, correct: 3, missed: 1, incorrect: 4, omissions: 1, nogo: 2, commissions: 1, changes: 1, changeErrors: 1, stops: 1, stopErrors: 1, rtMedian: 600, rtMean: 600, rtSd: null });
    expect(m.accuracy).toBe(38);
  });
  it('gives special measures only with enough comparable answers', () => {
    const few = Array.from({ length: 7 }, () => trial({ switched: true, rt: 700 }));
    const many = Array.from({ length: 20 }, () => trial());
    expect(summariseTrials([...few, ...many]).switchCost).toBeNull();
    expect(summariseTrials([...few, trial({ switched: true, rt: 700 }), ...many]).switchCost).toBe(200);
    expect(summariseTrials(many).switchCost).toBeNull();
    expect(summariseTrials(many).interferenceCost).toBeNull();
  });
  it('joins rounds', () => {
    const m = mergeMetrics([screen(100, 400), screen(50, 600)])!;
    expect(m).toMatchObject({ trials: 40, correct: 30, accuracy: 75, rtMedian: 467 });
    expect(mergeMetrics([])).toBeNull();
  });
});

describe('progression', () => {
  const base = (now: number, before: number[] = [], x: Partial<DecideInput> = {}): DecideInput => ({
    exercise: 'decision-override', mode: 'screen', from: { level: 2, step: 1 }, settings: defaultReactiveSettings('screen'), auto: true,
    now: { metrics: screen(now), rounds: [] }, before: before.map((a) => ({ metrics: screen(a), rounds: [] })), cognitive: 5, physical: null, lastCognitive: null, ...x,
  });
  it('goes up only after two stable trainings and changes one thing', () => {
    expect(decide(base(95))).toMatchObject({ action: 'maintain', reasons: ['highOnce'] });
    expect(decide(base(95, [90]))).toMatchObject({ action: 'progress', to: { level: 2, step: 2 }, changed: 'changes' });
    expect(decide(base(95, [90], { from: { level: 2, step: 2 } }))).toMatchObject({ to: { level: 3, step: 0 }, changed: 'level' });
    expect(decide(base(95, [90], { from: { level: 5, step: 2 } }))).toMatchObject({ action: 'maintain', reasons: ['top'] });
  });
  it('faster but less accurate is not progress', () => {
    const d = decide(base(88, [], { now: { metrics: screen(90, 300), rounds: [] }, before: [{ metrics: screen(100, 500), rounds: [] }] }));
    expect(d).toMatchObject({ action: 'maintain', reasons: ['fasterButWorse'] });
  });
  it('repeats, goes down and rests', () => {
    expect(decide(base(65))).toMatchObject({ action: 'repeat', reasons: ['midAccuracy'] });
    expect(decide(base(65, [60]))).toMatchObject({ action: 'regress', to: { level: 2, step: 0 } });
    expect(decide(base(40))).toMatchObject({ action: 'regress' });
    expect(decide(base(40, [], { from: { level: 1, step: 0 } }))).toMatchObject({ action: 'repeat', reasons: ['lowAccuracy', 'bottom'] });
    expect(decide(base(95, [95], { cognitive: 9 }))).toMatchObject({ action: 'recovery', reasons: ['tired'] });
    expect(decide(base(95, [95], { cognitive: 8, lastCognitive: 8 }))).toMatchObject({ action: 'recovery', reasons: ['twoHard'] });
    expect(decide(base(95, [95], { cognitive: 8 }))).toMatchObject({ action: 'maintain', reasons: ['hard'] });
    expect(decide(base(95, [95], { auto: false }))).toMatchObject({ action: 'maintain', reasons: ['manual'] });
  });
  it('uses own ratings with the ball and never without them', () => {
    const self = (losses: number, technique: 1 | 2 | 3 | 4 | 5, decisions: 0 | 1 | 2 | 3 | 4) => ({ metrics: null, rounds: [round(null, { losses, technique, decisions })] });
    const ball = (now: DecideInput['now'], before: DecideInput['before'] = []) => decide(base(0, [], { mode: 'ball', now, before }));
    expect(ball(self(1, 4, 3), [self(0, 4, 4)])).toMatchObject({ action: 'progress', reasons: ['controlStable'] });
    expect(ball(self(6, 4, 3))).toMatchObject({ action: 'repeat', reasons: ['losses'] });
    expect(ball(self(6, 2, 3))).toMatchObject({ action: 'regress', reasons: ['losses', 'technique'] });
    expect(ball({ metrics: null, rounds: [round(null)] })).toMatchObject({ action: 'maintain', reasons: ['noSelf'] });
  });
  it('every step of every exercise really changes the tasks', () => {
    for (const id of REACTIVE_IDS) {
      const s = defaultReactiveSettings('screen');
      let at: LevelState = { level: 1, step: 0 };
      let steps = 0;
      for (;;) {
        const up = stepUp(id, at, s);
        if (!up.changed) break;
        expect(resolveProfile(id, up.to, s)).not.toEqual(resolveProfile(id, at, s));
        at = up.to;
        steps++;
      }
      expect(steps).toBe(14);
      while (stepDown(id, at, s).changed) at = stepDown(id, at, s).to;
      expect(at).toEqual({ level: 1, step: 0 });
    }
  });
});

describe('test', () => {
  const all = (a: number) => Object.fromEntries(ASSESSMENT_BLOCKS.map((id) => [id, screen(a)])) as Record<AssessmentBlockId, ScreenMetrics>;
  it('suggests a careful starting level for every exercise', () => {
    expect(new Set(Object.values(levelsFromScreen(all(50))))).toEqual(new Set([1]));
    expect(levelsFromScreen(all(97))).toMatchObject({ 'dynamic-space': 3, 'chaos-football': 2 });
    const l = levelsFromScreen({ ...all(97), switching: screen(60) });
    expect(l).toMatchObject({ 'rule-shift': 1, 'priority-reaction': 1, 'dynamic-space': 3, 'chaos-football': 1 });
  });
  it('rates the ball part from own answers only', () => {
    const l = levelsFromBall(ballTestItems().map((i) => ({ exercise: i.exercise, self: { decisions: 4, losses: 0, technique: 5, cognitive: 4 } })));
    expect(l['dynamic-space']).toBe(3);
    expect(levelsFromBall([])['dynamic-space']).toBe(1);
  });
});

describe('programs', () => {
  const levels = everyExercise<LevelState>(() => ({ level: 3, step: 1 }));
  it('fits the chosen time', () => {
    for (const goal of GOALS) for (const minutes of [5, 10, 15, 20] as const) for (const mode of ['screen', 'ball'] as const) for (const light of [false, true]) {
      const items = buildSession({ exercises: exercisesFor(goal, levels), minutes, mode, levels, light });
      const got = planSeconds(items, REST_BETWEEN[mode]) / 60;
      expect(Math.abs(got - minutes), `${goal} ${minutes} ${mode} ${light}: ${got}`).toBeLessThan(minutes * 0.2 + 0.3);
      if (light) expect(items.every((i) => i.level === 2 && i.settings.tempo < 1)).toBe(true);
    }
    for (const id of READY_IDS) {
      const p = READY[id];
      const items = buildSession({ ...p, levels });
      expect(Math.abs(planSeconds(items, REST_BETWEEN[p.mode]) / 60 - p.minutes), id).toBeLessThan(p.minutes * 0.2 + 0.3);
    }
  });
  it('keeps the mix of everything for later', () => {
    expect(exercisesFor('complex', everyExercise<LevelState>(() => ({ level: 1, step: 0 })))).not.toContain('chaos-football');
    expect(exercisesFor('complex', levels)[0]).toBe('chaos-football');
  });
});

describe('calendar', () => {
  const start = '2027-01-04';
  const calendar = { ...emptyCalendar(), teamDays: [2, 4] as const, matchWeekday: 6 as const };
  const input = { id: 'c', createdAt: 1, start, minutes: 10 as const, today: start, calendar: { ...calendar, teamDays: [2, 4] as (2 | 4)[] }, aeroPlans: [], strPlans: [], season: 'in' as const };
  it('sees matches, hard days and both kinds of tiredness', () => {
    const base = { calendar: input.calendar, aeroPlans: [], strPlans: [], aeroLogs: [], strLogs: [], sessions: [], season: 'in' as const };
    expect(dayLoad({ ...base, day: '2027-01-09' })).toMatchObject({ level: 'activation', reasons: expect.arrayContaining(['match']) });
    expect(dayLoad({ ...base, day: '2027-01-08' }).level).toBe('activation');
    expect(dayLoad({ ...base, day: '2027-01-10' })).toMatchObject({ level: 'light', reasons: expect.arrayContaining(['matchAfter']) });
    expect(dayLoad({ ...base, day: '2027-01-06' }).level).toBe('free');
    expect(dayLoad({ ...base, day: '2027-01-06', strLogs: [{ day: '2027-01-05', rpe: 9, at: 1 }] }).reasons).toContain('tiredBody');
    expect(dayLoad({ ...base, day: '2027-01-06', sessions: [{ day: '2027-01-05', cognitive: 9, physical: 2, at: 1 }] }).reasons).toEqual(expect.arrayContaining(['tiredMind']));
  });
  it.each([4, 6, 8] as const)('builds a cycle of %i weeks around matches', (weeks) => {
    for (const perWeek of [2, 3, 4] as const) {
      const c = buildCycle({ ...input, weeks, perWeek, days: [1, 2, 3, 4, 5, 6, 0] });
      expect(c.weekNotes).toHaveLength(weeks);
      expect(c.sessions.filter((s) => s.kind === 'test').map((s) => s.week)).toEqual([1, weeks]);
      expect(new Set(c.sessions.map((s) => s.day)).size).toBe(c.sessions.length);
      for (const s of c.sessions) {
        expect(weekdayOf(s.day)).not.toBe(6);
        if ([5, 0].includes(weekdayOf(s.day))) expect(['light', 'test']).toContain(s.kind);
      }
      expect(new Set(c.sessions.filter((s) => s.kind === 'build').map((s) => s.goal)).size).toBeGreaterThan(2);
    }
  });
  it('says when there are not enough days', () => {
    expect(buildCycle({ ...input, weeks: 4, perWeek: 3, days: [1] }).weekNotes[1]).toContain('fewDays');
  });
});

describe('storage', () => {
  let db: NeuroDB;
  let n = 0;
  beforeEach(() => { db = new NeuroDB(`rfi-${n++}`); });
  const at = new Date(2027, 0, 4, 12).getTime();
  const done = (x: Partial<FinishedSession> = {}, accuracy = 95, level: Level = 1): FinishedSession => ({
    mode: 'screen', source: 'exercise', cognitive: 4, physical: null,
    items: [{ item: { exercise: 'rule-shift', level, auto: true, settings: defaultReactiveSettings('screen') }, rounds: [round(screen(accuracy)), round(screen(accuracy)), round(screen(accuracy))] }], ...x,
  });
  it('saves a training with the decision, XP and achievements', async () => {
    const a = (await saveReactiveSession(db, done(), at))!;
    expect(a.session.items[0]!.decision.action).toBe('maintain');
    expect(a.achievements).toEqual(['rfi-first']);
    expect(a.session.xp).toBeGreaterThan(20);
    const b = (await saveReactiveSession(db, done(), at + 86_400_000))!;
    expect(b.session.items[0]!.decision.action).toBe('progress');
    expect((await getProfile(db)).levels.screen['rule-shift']).toEqual({ level: 1, step: 1 });
    expect((await getProfile(db)).levels.ball['rule-shift']).toEqual({ level: 1, step: 0 });
    expect(await saveReactiveSession(db, done({ items: [] }), at)).toBeNull();
  });
  it('trying another level by hand does not move the own one', async () => {
    await saveReactiveSession(db, done({}, 30, 4), at);
    expect((await getProfile(db)).levels.screen['rule-shift']).toEqual({ level: 1, step: 0 });
    await setLevel(db, 'screen', 'rule-shift', 4);
    await saveReactiveSession(db, done({}, 30, 4), at + 1);
    expect((await getProfile(db)).levels.screen['rule-shift']).toEqual({ level: 3, step: 1 });
  });
  it('completes the daily challenge of this kind', async () => {
    let day = at;
    while (challengeFor(new Date(day).toLocaleDateString('sv')).kind !== 'reactive') day += 86_400_000;
    expect((await saveReactiveSession(db, done(), day))!.challengeXp).toBe(50);
    expect((await saveReactiveSession(db, done(), day + 1000))!.challengeXp).toBe(0);
  });
  it('keeps both parts of the test apart and applies levels on request', async () => {
    const all = Object.fromEntries(ASSESSMENT_BLOCKS.map((id) => [id, screen(97)])) as Record<AssessmentBlockId, ScreenMetrics>;
    const t = await saveScreenTest(db, all, at);
    expect(t.ball).toBeUndefined();
    expect((await getProfile(db)).levels.screen['dynamic-space'].level).toBe(1);
    await applyLevels(db, 'screen', t.levels);
    expect((await getProfile(db)).levels.screen['dynamic-space'].level).toBe(3);
    expect((await getProfile(db)).levels.ball['dynamic-space'].level).toBe(1);
    const b = await saveBallTest(db, [{ exercise: 'dynamic-space', self: { decisions: 3, losses: 1, technique: 4 } }], at);
    expect(b.screen).toBeUndefined();
  });
  it('moves the cycle after a new match and keeps finished days', async () => {
    const c = await createCycle(db, { weeks: 4, minutes: 10, perWeek: 3, days: [1, 2, 3, 4, 5, 6, 0], start: '2027-01-04' }, at);
    const s = c.sessions.find((x) => x.kind === 'build')!;
    await toggleMatch(db, s.day, true, at);
    const after = (await db.rfiCycles.get(c.id))!;
    expect(after.sessions.some((x) => x.day === s.day)).toBe(false);
    await saveCalendar(db, { matchWeekday: 6 }, at);
    expect((await db.rfiCycles.get(c.id))!.sessions.every((x) => weekdayOf(x.day) !== 6)).toBe(true);
  });
  it('goes through export, import, damaged files and reset', async () => {
    await saveReactiveProfile(db, { season: 'pre' }, at);
    await saveReactiveSession(db, done(), at);
    await saveReactiveSession(db, { ...done(), mode: 'ball', physical: 5, items: [{ item: { exercise: 'dynamic-space', level: 1, auto: true, settings: defaultReactiveSettings('ball') }, rounds: [round(null, { decisions: 3, losses: 2, technique: 4 })] }] }, at + 1);
    await saveBallTest(db, [{ exercise: 'dynamic-space', self: { decisions: 3, losses: 1, technique: 4 } }], at);
    await createCycle(db, { weeks: 4, minutes: 10, perWeek: 3, days: [1, 3, 5], start: '2027-01-04' }, at);
    const p = { id: 'p', name: 'Own', createdAt: at, restBetweenSec: 30, items: ballTestItems() };
    await saveReactiveProgram(db, p);
    await duplicateReactiveProgram(db, p, 'Copy', at);
    const file = JSON.stringify(await exportBackup(db));
    const other = new NeuroDB(`rfi-other-${n}`);
    await importBackup(other, parseBackup(file));
    expect(await other.rfiSessions.count()).toBe(2);
    expect(await other.rfiPrograms.count()).toBe(2);
    expect((await other.rfiProfile.get('me'))?.season).toBe('pre');
    const bad = JSON.parse(file);
    bad.data.rfiPrograms[0].items[0].settings.roundSec = 0;
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('damaged');
    const old = JSON.parse(file);
    old.version = 4;
    for (const k of Object.keys(old.data)) if (k.startsWith('rfi')) delete old.data[k];
    expect(parseBackup(JSON.stringify(old)).data.rfiSessions).toEqual([]);
    await resetStatistics(other);
    expect(await other.rfiSessions.count() + await other.rfiTests.count() + await other.rfiCycles.count()).toBe(0);
    expect(await other.rfiPrograms.count()).toBe(2);
  });
  it('interval data from version 4 survives the update', async () => {
    const old = new Dexie('from-v4');
    old.version(4).stores({ results: 'id, exerciseId, finishedAt, sessionId', ivPlans: 'id, createdAt', ivLogs: 'id, at' });
    await old.table('ivPlans').put({ id: 'mine', createdAt: 3 });
    old.close();
    const next = new NeuroDB('from-v4');
    expect(await next.ivPlans.count()).toBe(1);
    expect(await next.rfiSessions.count()).toBe(0);
    next.close();
  });
  it('recommends, ranks by accuracy and shows no profile without trainings', async () => {
    const free = { level: 'free' as const, reasons: [], matchTo: null };
    const profile = defaultReactiveProfile();
    const next = (rows: ReturnType<typeof rowsOf>, load = free as Parameters<typeof nextTraining>[0]['load']) => nextTraining({ profile, rows, mode: 'screen', assessed: false, load, today: '2027-01-04' });
    expect(next([])).toEqual({ kind: 'assess' });
    expect(next([], { ...free, level: 'activation' })).toEqual({ kind: 'ready', id: 'prematch' });
    expect(abilityProfile(profile, [], 'screen').every((x) => x.share === null)).toBe(true);
    await saveReactiveSession(db, done({}, 95), at);
    await saveReactiveSession(db, done({}, 80), at + 1);
    const rows = rowsOf(await db.rfiSessions.toArray());
    expect(personalBests(rows)[0]!.accuracy).toBe(95);
    expect(next(rows).kind).toBe('goal');
    expect(achievementProgress([], await db.rfiSessions.toArray()).find((x) => x.id === 'streak-3')!.have).toBe(1);
  });
});

it('every source has a DOI', () => {
  for (const [title, doi] of Object.values(SOURCES)) {
    expect(doi).toMatch(/^10\.\d{4,9}\//);
    expect(title.length).toBeGreaterThan(30);
  }
  expect(LEVELS).toHaveLength(5);
  expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
});
