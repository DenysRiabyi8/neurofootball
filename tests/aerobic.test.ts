import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { applyDecision, decide, doseAfterBreak, type History, type Outcome, warnings } from '@/aerobic/core/adapt';
import { daysBetween, mondayOf, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { estimatedHrMax, hrZone, masFromSixMinutes, masFromTrial, masFromVameval, paceLabel, sessionLoad, shuttleMetres, straightMetres } from '@/aerobic/core/formulas';
import { readiness, screen, SCREEN_QUESTIONS } from '@/aerobic/core/health';
import { buildPlan, isMatch, keyFit, moveOptions, type PlanInput, plannedDose, replan } from '@/aerobic/core/plan';
import { prescribe, sessionSounds, timeline } from '@/aerobic/core/prescribe';
import { doseAt, doseVolume, fitDose, lightDose, PROTOCOLS, sessionSeconds, topLevel } from '@/aerobic/core/protocols';
import { SOURCES, sourceUrl } from '@/aerobic/core/sources';
import { adherence, weeklyLoad } from '@/aerobic/core/stats';
import { compareTests, currentFitness, iftScript, progressAt, scoreTest, TESTS, vamevalScript, yoyoScript } from '@/aerobic/core/tests';
import { type AerobicLog, type AerobicProfile, type AerobicTest, type Fitness, PROTOCOL_IDS, TEST_IDS, type Weeks } from '@/aerobic/core/types';
import { createPlan, defaultAerobicProfile, saveAerobicProfile, saveOther, saveRun, saveTest, toggleMatch } from '@/aerobic/service';
import { exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { sound } from '@/services/sound';

const fit = (x: Partial<Fitness> = {}): Fitness => ({ mas: 15, masDay: '2026-01-01', vift: 18, viftDay: '2026-01-01', hrMax: 200, hrEstimated: false, ...x });
const NONE = fit({ mas: null, vift: null, hrMax: null });
const profile = (x: Partial<AerobicProfile> = {}): AerobicProfile => ({ ...defaultAerobicProfile(), updatedAt: 1, ...x });
const test = (x: Partial<AerobicTest>): AerobicTest => ({ id: 't', testId: 'ift', at: 1, day: '2026-01-01', input: {}, value: 18, mas: null, vift: 18, hrMax: null, ...x });

describe('formulas', () => {
  it('turns speed into pace and metres', () => {
    expect(paceLabel(15)).toBe('4:00');
    expect(paceLabel(14.3)).toBe('4:12');
    expect(straightMetres(18, 30)).toBeCloseTo(150);
  });
  // [VIFT, seconds, shuttle, metres] at 95%, from the author's own spreadsheet
  it.each([[15.5, 15, 40, 58.491], [16, 15, 40, 60.378], [18.5, 15, 40, 69.812], [15, 30, 50, 113.208], [18, 30, 50, 135.85], [22, 30, 50, 161.975]])('shuttle distance matches the published sheet: VIFT %d, %d s, %d m', (vift, sec, length, metres) => {
    expect(shuttleMetres(vift * 0.95, sec, length).metres).toBeCloseTo(metres, 2);
  });
  it('estimates MAS only from tests that measure it', () => {
    expect(masFromVameval(15, 30)).toBe(15.25);
    expect(masFromVameval(15, 0)).toBe(15);
    expect(masFromVameval(15, 500)).toBeLessThan(15.5);
    expect(masFromSixMinutes(1500)).toBe(15);
    // At 2000 m the correction factor is 1
    expect(masFromTrial(2000, 480)).toBe(15);
    expect(masFromTrial(1200, 270)).toBeCloseTo(16 * 0.9064, 2);
    expect(masFromTrial(1000, 200)).toBeNull();
    expect(masFromTrial(2400, 500)).toBeNull();
  });
  it('estimates heart rate and load', () => {
    expect(estimatedHrMax(20)).toBe(194);
    expect(hrZone(200, [0.9, 0.95])).toEqual([180, 190]);
    expect(sessionLoad(7, 40)).toBe(280);
  });
});

describe('test scripts', () => {
  it('30-15 IFT: 45 s stages, +0.5 km/h, start lines follow the run', () => {
    const { stages, beeps } = iftScript();
    expect(stages.slice(0, 3).map((s) => [s.start, s.speed])).toEqual([[0, 8], [45, 8.5], [90, 9]]);
    // 8 km/h: 40 m, one turn of 0.7 s, 25.1 m back → past B, walks on to A
    expect(stages[0]!.metres).toBeCloseTo((30 - 0.7) * (8 / 3.6), 3);
    expect(stages[0]!.startLine).toBe('A');
    expect(stages[1]!.startLine).toBe('A');
    expect(beeps.filter((b) => b.stage === 0).map((b) => b.cue)).toEqual(['go', 'count', 'count', 'count', 'double']);
    for (const s of stages) expect(['A', 'B', 'C']).toContain(s.startLine);
    expect(stages.every((s) => s.metres > 0 && s.metres <= (s.speed / 3.6) * 30 + 1e-9)).toBe(true);
    expect(iftScript(10).stages[0]!.speed).toBe(10);
  });
  it('Yo-Yo IR1 and IR2 follow the published tables', () => {
    const one = yoyoScript('yoyo1').stages;
    const at = (list: typeof one, total: number) => list.find((s) => s.total === total)!;
    expect(one.slice(0, 12).map((s) => s.speed)).toEqual([10, 12, 13, 13, 13.5, 13.5, 13.5, 14, 14, 14, 14, 14.5]);
    expect([at(one, 160).label, at(one, 440).label, at(one, 760).label, at(one, 1600).label, at(one, 2040).label]).toEqual(['11.2', '13.4', '14.8', '17.5', '18.8']);
    expect([at(one, 1080).speed, at(one, 1120).speed, at(one, 3640).speed]).toEqual([15, 15.5, 19]);
    const two = yoyoScript('yoyo2').stages;
    expect(two.slice(0, 12).map((s) => s.speed)).toEqual([13, 15, 16, 16, 16.5, 16.5, 16.5, 17, 17, 17, 17, 17.5]);
    expect([at(two, 440).label, at(two, 1080).speed, at(two, 2680).speed]).toEqual(['19.4', 18, 20.5]);
    expect(one[0]!.runSec).toBeCloseTo(14.4);
    expect(one[1]!.start).toBeCloseTo(24.4);
  });
  it('VAMEVAL: a cone every 20 m, faster every minute', () => {
    const { stages, beeps } = vamevalScript();
    expect(stages.slice(0, 3).map((s) => s.speed)).toEqual([8, 8.5, 9]);
    const first = beeps.filter((b) => b.stage === 0 && b.cue === 'count').map((b) => b.at);
    expect(first[0]).toBe(9000);
    expect(first).toHaveLength(6);
    // Cone 7 at 140 m falls into stage two: 60 s + 6.67 m at 8.5 km/h
    const next = beeps.find((b) => b.stage === 1 && b.cue === 'count')!;
    expect(next.at).toBeCloseTo(60_000 + (140 - (8 / 3.6) * 60) / (8.5 / 3.6) * 1000, -1);
  });
  it('sounds never go back in time', () => {
    for (const s of [iftScript(), yoyoScript('yoyo1'), yoyoScript('yoyo2'), vamevalScript()]) {
      expect(s.beeps.every((b, i) => !i || b.at >= s.beeps[i - 1]!.at)).toBe(true);
    }
  });
  it('knows how many stages are completed', () => {
    const s = iftScript();
    expect(progressAt(s, 29).completed).toBe(0);
    expect(progressAt(s, 31)).toMatchObject({ completed: 1, resting: true });
    expect(progressAt(s, 46)).toMatchObject({ completed: 1, resting: false });
    expect(progressAt(vamevalScript(), 125).completed).toBe(2);
  });
});

describe('scores', () => {
  it('never turns one test into another', () => {
    expect(scoreTest('ift', { stage: 18.5 })).toEqual({ value: 18.5, mas: null, vift: 18.5 });
    expect(scoreTest('yoyo1', { metres: 1600 })).toEqual({ value: 1600, mas: null, vift: null });
    expect(scoreTest('vameval', { stage: 15, extraSec: 30 })).toEqual({ value: 15.25, mas: 15.25, vift: null });
    const f = currentFitness([test({})], null, null);
    expect([f.mas, f.vift]).toEqual([null, 18]);
  });
  it('refuses impossible values', () => {
    expect(scoreTest('ift', { stage: 30 })).toBeNull();
    expect(scoreTest('six', { metres: 5000 })).toBeNull();
    expect(scoreTest('yoyo1', { metres: 45 })).toBeNull();
    expect(scoreTest('mas', { metres: 2000, seconds: 60 })).toBeNull();
    expect(scoreTest('mas', {})).toBeNull();
  });
  it('takes the latest test of each kind and prefers measured pulse', () => {
    const f = currentFitness([test({ at: 1, vift: 17 }), test({ at: 3, vift: 18 }), test({ at: 2, testId: 'six', mas: 15, vift: null, hrMax: 201 })], null, 194);
    expect(f).toMatchObject({ vift: 18, mas: 15, hrMax: 201, hrEstimated: false });
    expect(currentFitness([], null, 194)).toMatchObject({ hrMax: 194, hrEstimated: true });
  });
  it('calls a small change noise', () => {
    expect(compareTests(test({ testId: 'yoyo1', value: 1640 }), test({ testId: 'yoyo1', value: 1600 })).verdict).toBe('noise');
    expect(compareTests(test({ value: 18.5 }), test({ value: 18 })).verdict).toBe('better');
    expect(compareTests(test({ value: 17 }), test({ value: 18 })).verdict).toBe('worse');
    expect(compareTests(test({ testId: 'mas', value: 16 }), test({ testId: 'mas', value: 15 })).verdict).toBe('unknown');
  });
});

describe('protocols', () => {
  it('has published numbers', () => {
    const at = (id: keyof typeof PROTOCOLS, f: Fitness) => prescribe(PROTOCOLS[id], doseAt(PROTOCOLS[id], 2), f, 0)!;
    expect(at('s15', fit({ vift: null }))).toMatchObject({ speed: 18, metres: 75, reference: 'mas' });
    expect(at('s15', fit())).toMatchObject({ speed: 17.1, reference: 'vift' });
    expect(at('s3030', fit())).toMatchObject({ speed: 15, restSpeed: 7.5, metres: 125 });
    expect(at('four', fit())).toMatchObject({ dose: { sets: 1, reps: 4, work: 240 }, hr: [180, 190] });
    expect(at('viftref', fit())).toMatchObject({ speed: 16.2, percent: 90 });
    expect(at('football', fit())).toMatchObject({ shuttle: 40 });
    expect(at('football', fit()).metres).toBeLessThan(straightMetres(16.7, 30));
  });
  it('gives no speed without a test', () => {
    const p = prescribe(PROTOCOLS.four, doseAt(PROTOCOLS.four, 0), NONE, 0)!;
    expect(p).toMatchObject({ reference: 'rpe', speed: null, metres: null, workMetres: null, hr: null });
    expect(prescribe(PROTOCOLS.masref, doseAt(PROTOCOLS.masref, 0), fit({ mas: null }), 0)).toBeNull();
    expect(prescribe(PROTOCOLS.viftref, doseAt(PROTOCOLS.viftref, 0), fit({ vift: null }), 0)).toBeNull();
  });
  it('every step adds volume and the light version removes about half', () => {
    for (const id of PROTOCOL_IDS) {
      const p = PROTOCOLS[id];
      const v = p.steps.map((_, i) => doseVolume(doseAt(p, i)));
      expect(v.every((x, i) => !i || x > v[i - 1]!), id).toBe(true);
      for (let i = 0; i <= topLevel(p); i++) {
        const share = doseVolume(lightDose(p, doseAt(p, i))) / v[i]!;
        expect(share, `${id} ${i}`).toBeGreaterThanOrEqual(0.4);
        expect(share, `${id} ${i}`).toBeLessThanOrEqual(1.01);
        if (v[i]! / p.work > 3) expect(share).toBeLessThanOrEqual(0.67);
      }
      expect(p.sources.length, id).toBeGreaterThan(0);
    }
  });
  it('series of short intervals stay within 8 minutes, except the published 30/30', () => {
    for (const id of ['s15', 's3015', 'viftref', 'short'] as const) {
      const p = PROTOCOLS[id];
      for (const [, reps] of p.steps) expect(reps * (p.work + p.rest)).toBeLessThanOrEqual(480);
    }
  });
  it('fits the time the player has', () => {
    for (const id of PROTOCOL_IDS) for (const m of [30, 45, 60, 75]) {
      const { dose, level } = fitDose(PROTOCOLS[id], 4, m);
      expect(sessionSeconds(PROTOCOLS[id], dose), `${id} ${m}`).toBeLessThanOrEqual(m * 60);
      expect(level).toBeLessThanOrEqual(4);
    }
    expect(fitDose(PROTOCOLS.long, 4, 30).trimmed).toBe(true);
  });
  it('the timeline adds up and ends with the finish signal', () => {
    for (const id of PROTOCOL_IDS) {
      const p = prescribe(PROTOCOLS[id], doseAt(PROTOCOLS[id], 1), fit(), 0)!;
      const t = timeline(p);
      const end = t.at(-1)!.start + t.at(-1)!.sec;
      expect(end - p.totalSec, id).toBe(id === 'easy' ? 0 : 10);
      expect(t.filter((s) => s.kind === 'work')).toHaveLength(p.dose.sets * p.dose.reps);
      expect(t.filter((s) => s.kind === 'work').reduce((a, s) => a + s.sec, 0)).toBe(p.workSec);
      const e = sessionSounds(t);
      expect(e.at(-1)).toEqual({ at: end * 1000, cue: 'finish' });
      expect(e.filter((x) => x.cue === 'go')).toHaveLength(p.dose.sets * p.dose.reps);
    }
  });
  it('every source has a link', () => {
    for (const id of Object.keys(SOURCES) as (keyof typeof SOURCES)[]) expect(() => new URL(sourceUrl(id))).not.toThrow();
    for (const id of TEST_IDS) expect(TESTS[id].sources.length).toBeGreaterThan(0);
  });
});

describe('health', () => {
  const all = (x: object = {}) => ({ ...Object.fromEntries(SCREEN_QUESTIONS.map((q) => [q, false])), ...x });
  it('blocks a maximal test when it is not safe', () => {
    expect(screen({})).toBeNull();
    expect(screen(all())).toBe('clear');
    expect(screen({ warning: true })).toBe('doctor');
    expect(screen(all({ disease: true, inactive: true }))).toBe('doctor');
    expect(screen(all({ illness: true }))).toBe('postpone');
    expect(screen(all({ inactive: true }))).toBe('build');
    expect(screen(all({ tired: true }))).toBe('postpone');
    expect(screen(all({ youth: true }))).toBe('adult');
  });
  const ok = { sleep: 4, fatigue: 4, legs: 4, mood: 4, symptoms: [] } as const;
  const free = { sinceMatch: null, toMatch: null, sinceKey: null, yesterdayRpe: 0 };
  const level = (r: object, c: object = {}, key = true) => readiness({ ...ok, symptoms: [], ...r }, { ...free, ...c }, key).level;
  it('changes today by how the player feels', () => {
    expect(level({})).toBe('go');
    expect(level({ symptoms: ['chest'] })).toBe('stop');
    expect(level({ symptoms: ['illness'] })).toBe('rest');
    expect(level({ symptoms: ['pain'] })).toBe('rest');
    expect(level({ sleep: 2, fatigue: 2, legs: 2, mood: 2 })).toBe('easy');
    expect(level({ sleep: 1, legs: 1 })).toBe('easy');
    expect(level({ sleep: 2, fatigue: 3, legs: 2, mood: 3 })).toBe('light');
    expect(level({}, { yesterdayRpe: 9 })).toBe('light');
  });
  it('protects the days around a match', () => {
    expect(level({}, { sinceMatch: 2 })).toBe('easy');
    expect(level({}, { sinceMatch: 3 })).toBe('go');
    expect(level({}, { toMatch: 1 })).toBe('easy');
    expect(level({}, { toMatch: 0 })).toBe('rest');
    expect(level({}, { sinceMatch: 1 }, false)).toBe('go');
  });
});

describe('decision after a session', () => {
  const o = (x: Partial<Outcome> = {}): Outcome => ({ day: '2026-03-10', protocolId: 's15', level: 1, light: false, plannedReps: 20, doneReps: 20, rpe: 7, fatigue: 4, wellbeing: 4, recovery: 4, symptoms: [], ...x });
  const h = (x: Partial<History> = {}): History => ({ previous: [], goal: 'build', ...x });
  const past = (action: 'keep' | 'up' | 'down', reasons: string[], level = 1) => [{ level, light: false, decision: { action, reasons } } as unknown as AerobicLog];

  it('does not add volume after one good session', () => expect(decide(o(), h())).toMatchObject({ action: 'keep', reasons: ['firstClean'], to: 1 }));
  it('adds one step after two good sessions in a row', () => expect(decide(o(), h({ previous: past('keep', ['firstClean']) }))).toMatchObject({ action: 'up', reasons: ['twoClean'], to: 2 }));
  it('needs two good sessions at the same dose', () => expect(decide(o(), h({ previous: past('up', ['twoClean'], 0) }))).toMatchObject({ action: 'keep', reasons: ['firstClean'] }));
  it('does not count a hard session as a good one', () => expect(decide(o(), h({ previous: past('keep', ['rpeHigh']) })).action).toBe('keep'));
  it('adds a step at once when it was too easy', () => expect(decide(o({ rpe: 5 }), h())).toMatchObject({ action: 'up', reasons: ['easyRpe'] }));
  it('never adds twice within a week', () => {
    expect(decide(o({ rpe: 5 }), h({ lastUp: '2026-03-06' }))).toMatchObject({ action: 'keep', reasons: ['rampLimit'] });
    expect(decide(o({ rpe: 5 }), h({ lastUp: '2026-03-03' })).action).toBe('up');
  });
  it('stops at the highest dose', () => expect(decide(o({ rpe: 5, level: 4 }), h())).toMatchObject({ action: 'keep', reasons: ['topDose'] }));
  it('one mild sign keeps the dose, two lower it', () => {
    expect(decide(o({ rpe: 9 }), h())).toMatchObject({ action: 'keep', reasons: ['rpeHigh'] });
    expect(decide(o({ rpe: 9, doneReps: 17 }), h())).toMatchObject({ action: 'down', to: 0, reasons: ['incomplete', 'rpeHigh'] });
  });
  it('one serious sign lowers the dose', () => {
    expect(decide(o({ rpe: 10 }), h()).action).toBe('down');
    expect(decide(o({ doneReps: 10 }), h()).action).toBe('down');
    expect(decide(o({ fatigue: 2, wellbeing: 2, recovery: 2 }), h()).action).toBe('down');
  });
  it('a second drop in a row turns the next intervals into an easy run', () => {
    expect(decide(o({ rpe: 10 }), h({ previous: past('down', ['rpeVeryHigh']) }))).toMatchObject({ action: 'easy', to: 0 });
    expect(decide(o({ rpe: 10, level: 0 }), h())).toMatchObject({ action: 'easy', to: 0, reasons: ['rpeVeryHigh', 'floorDose'] });
  });
  it('symptoms stop hard work until a new check', () => {
    const d = decide(o({ symptoms: ['dizzy'] }), h());
    expect(d).toMatchObject({ action: 'pause', to: 0 });
    expect(applyDecision(profile(), d, '2026-03-10').hold).toBe(true);
  });
  it('uses measured pulse', () => {
    expect(warnings(o({ protocolId: 'four', hrAvg: 196, hrTop: 190 }))).toEqual(['hrHigh']);
    expect(warnings(o({ protocolId: 'four', hrAvg: 188, hrTop: 190 }))).toEqual([]);
  });
  it('does not grow in recovery weeks and in maintenance', () => {
    expect(decide(o({ rpe: 4, light: true }), h())).toMatchObject({ action: 'keep', reasons: ['light'] });
    expect(decide(o({ rpe: 4 }), h({ goal: 'maintain' }))).toMatchObject({ action: 'keep', reasons: ['maintain'] });
  });
  it('steps back after a break', () => {
    expect(doseAfterBreak(3, '2026-03-01', '2026-03-10')).toBe(3);
    expect(doseAfterBreak(3, '2026-03-01', '2026-03-15')).toBe(2);
    expect(doseAfterBreak(3, '2026-01-01', '2026-03-15')).toBe(0);
    expect(doseAfterBreak(2, null, '2026-03-15')).toBe(2);
  });
});

describe('program', () => {
  const START = '2026-03-02';
  const input = (x: Partial<PlanInput> = {}): PlanInput => ({ id: 'p', createdAt: 0, start: START, weeks: 8, profile: profile({ days: [1, 2, 3, 4, 5, 6, 0] }), fitness: fit(), retest: 'ift', today: START, ...x });

  it('keeps every rule for many calendars', () => {
    const daySets = [[1, 3, 5], [2, 4], [1, 2, 3, 4, 5, 6, 0], [6, 0], [3]] as const;
    for (const weeks of [4, 6, 8, 12] as Weeks[]) for (const days of daySets) for (const matchWeekday of [null, 0, 3, 6] as const) for (const teamDays of [[], [2, 4], [1, 2, 3, 4, 5]] as const) {
      const p = profile({ days: [...days], matchWeekday, teamDays: [...teamDays] });
      const plan = buildPlan(input({ weeks, profile: p }));
      const hard = plan.sessions.filter((s) => s.kind !== 'easy');
      expect(new Set(plan.sessions.map((s) => s.day)).size).toBe(plan.sessions.length);
      expect(new Set(plan.sessions.map((s) => s.id)).size).toBe(plan.sessions.length);
      expect(plan.weekNotes).toHaveLength(weeks);
      for (const s of plan.sessions) {
        expect(p.days).toContain(weekdayOf(s.day));
        expect(isMatch(p, s.day)).toBe(false);
        expect(daysBetween(START, s.day)).toBeLessThan(weeks * 7);
      }
      for (const s of hard) {
        expect(keyFit(p, s.day)).toBeGreaterThan(0);
        if (s.kind === 'test') expect(keyFit(p, s.day)).toBe(2);
        if (keyFit(p, s.day) === 1) expect(s.light).toBe(true);
        for (const x of hard) if (x !== s) expect(Math.abs(daysBetween(x.day, s.day))).toBeGreaterThanOrEqual(2);
      }
      for (let w = 1; w <= weeks; w++) expect(hard.filter((s) => s.week === w).length).toBeLessThanOrEqual(matchWeekday === null && teamDays.length < 5 ? 2 : 1);
    }
  });
  it('has recovery weeks and tests where promised', () => {
    const weeksOf = (weeks: Weeks) => buildPlan(input({ weeks })).sessions.filter((s) => s.kind === 'test').map((s) => s.week);
    expect([weeksOf(4), weeksOf(6), weeksOf(8), weeksOf(12)]).toEqual([[4], [6], [4, 8], [4, 8, 12]]);
    const plan = buildPlan(input());
    expect(plan.sessions.filter((s) => s.week === 4 && s.kind === 'key').every((s) => s.light)).toBe(true);
    expect(plan.sessions.filter((s) => s.week === 3).some((s) => s.light)).toBe(false);
  });
  it('gives beginners two easy weeks first', () => {
    const plan = buildPlan(input({ profile: profile({ experience: 'new' }) }));
    expect(plan.sessions.filter((s) => s.week <= 2).every((s) => s.kind === 'easy')).toBe(true);
    expect(plan.sessions.some((s) => s.kind === 'key' && s.week === 3)).toBe(true);
    expect(plan.sessions.some((s) => s.protocolId === 's15')).toBe(false);
  });
  it('covers both families even with one session a week', () => {
    const plan = buildPlan(input({ profile: profile({ days: [3], teamDays: [1, 2, 3, 4, 5] }) }));
    const families = plan.sessions.filter((s) => s.kind === 'key').map((s) => PROTOCOLS[s.protocolId!].family);
    expect(new Set(families)).toEqual(new Set(['long', 'short']));
  });
  it('uses only protocols the player can follow without tests', () => {
    const plan = buildPlan(input({ fitness: NONE }));
    for (const s of plan.sessions) if (s.protocolId) expect(PROTOCOLS[s.protocolId].rpeAllowed).toBe(true);
  });
  it('a new match moves only the days ahead', () => {
    const plan = buildPlan(input());
    const today = shiftDay(START, 9);
    const p = profile({ days: [1, 2, 3, 4, 5, 6, 0], matches: { [shiftDay(START, 12)]: true } });
    const next = replan(plan, p, fit(), 'ift', today, new Set());
    expect(next.sessions.filter((s) => s.day < today)).toEqual(plan.sessions.filter((s) => s.day < today));
    expect(next.sessions.some((s) => s.day === shiftDay(START, 12))).toBe(false);
    for (const s of next.sessions.filter((x) => x.day >= today && x.kind === 'key')) expect(keyFit(p, s.day)).toBeGreaterThan(0);
  });
  it('replanning without changes changes nothing', () => {
    const p = profile();
    const plan = buildPlan(input({ profile: p }));
    expect(replan(plan, p, fit(), 'ift', START, new Set())).toEqual(plan);
  });
  it('moves a session only to allowed days', () => {
    const p = profile({ matchWeekday: 6 });
    const plan = buildPlan(input({ profile: p }));
    const s = plan.sessions.find((x) => x.kind === 'key')!;
    for (const d of moveOptions(plan, s, p, START)) expect(keyFit(p, d)).toBe(2);
  });
  it('the dose follows the profile, not the calendar', () => {
    const p = profile({ minutes: 75 });
    const s = buildPlan(input({ profile: p })).sessions.find((x) => x.kind === 'key' && !x.light)!;
    const family = PROTOCOLS[s.protocolId!].family;
    expect(plannedDose(s, { ...p, dose: { ...p.dose, [family]: 2 } }).level).toBe(2);
  });
  it('works across a clock change', () => {
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(shiftDay('2026-10-24', 2)).toBe('2026-10-26');
    expect(mondayOf('2026-03-01')).toBe('2026-02-23');
  });
});

describe('statistics', () => {
  const log = (x: Partial<AerobicLog>): AerobicLog => ({ id: 'l', kind: 'run', at: 0, day: '2026-03-10', minutes: 40, rpe: 7, load: 280, protocolId: 's15', ...x });
  it('sums load by calendar week', () => {
    const w = weeklyLoad([log({ metres: 1000 }), log({ kind: 'team', load: 400, day: '2026-03-15' }), log({ day: '2026-03-08' }), log({ day: '2020-01-01' })], 2, '2026-03-12');
    expect(w).toEqual([{ week: '2026-03-02', run: 280, other: 0, metres: 0, minutes: 40 }, { week: '2026-03-09', run: 280, other: 400, metres: 1000, minutes: 80 }]);
  });
  it('counts adherence only from sessions that were due', () => {
    const plan = buildPlan({ id: 'p', createdAt: 0, start: '2026-03-02', weeks: 4, profile: profile(), fitness: fit(), retest: 'ift', today: '2026-03-02' });
    expect(adherence(plan, [], [], '2026-03-02')).toMatchObject({ due: 0, percent: null });
    const first = plan.sessions[0]!;
    expect(adherence(plan, [log({ planId: 'p', plannedId: first.id })], [], plan.sessions[2]!.day)).toMatchObject({ done: 1, due: 2, percent: 50 });
  });
});

describe('storage', () => {
  let db: NeuroDB;
  let n = 0;
  const now = new Date(2026, 2, 2, 10).getTime();
  const report = { doneReps: 0, minutes: 40, rpe: 7, fatigue: 4, wellbeing: 4, recovery: 4, symptoms: [] } as const;
  beforeEach(() => {
    db = new NeuroDB(`aero-${n++}`);
  });

  it('a test changes the speeds of the active program', async () => {
    await saveAerobicProfile(db, { experience: 'trained', days: [1, 3, 5] }, now);
    await createPlan(db, 8, '2026-03-02', 'build', now);
    expect((await db.aeroPlans.toArray())[0]!.sessions.some((s) => s.protocolId === 's15')).toBe(false);
    await saveTest(db, 'ift', { stage: 18 }, 198, now);
    expect((await db.aeroPlans.toArray())[0]!.sessions.some((s) => ['s15', 'football'].includes(s.protocolId!))).toBe(true);
    await expect(saveTest(db, 'ift', { stage: 40 }, null, now)).rejects.toThrow();
  });
  it('saves a run, the decision and the new dose together', async () => {
    await saveAerobicProfile(db, { experience: 'some' }, now);
    const dose = doseAt(PROTOCOLS.s15, 1);
    const p = prescribe(PROTOCOLS.s15, dose, fit(), 0)!;
    const run = (at: number, x: object = {}) => saveRun(db, p, { ...report, symptoms: [], doneReps: 20, ...x }, { level: 1, light: false }, at);
    expect((await run(now)).decision?.action).toBe('keep');
    const second = await run(now + 3 * 86_400_000);
    expect(second).toMatchObject({ load: 280, metres: p.metres! * 20, decision: { action: 'up' } });
    expect((await db.aeroProfile.get('me'))!.dose).toEqual({ long: 1, short: 2, easy: 1 });
    await run(now + 6 * 86_400_000, { symptoms: ['chest'] });
    expect((await db.aeroProfile.get('me'))!.hold).toBe(true);
  });
  it('experience sets the starting dose once, high team load lowers it', async () => {
    await saveAerobicProfile(db, { experience: 'trained', teamDays: [1, 2, 3, 4] }, now);
    expect((await db.aeroProfile.get('me'))!.dose.long).toBe(1);
    await db.aeroProfile.update('me', { 'dose.long': 3 } as object);
    await saveAerobicProfile(db, { experience: 'trained', minutes: 60 }, now);
    expect((await db.aeroProfile.get('me'))!.dose.long).toBe(3);
  });
  it('backup carries the module, old files still open', async () => {
    await saveAerobicProfile(db, { experience: 'some' }, now);
    await saveTest(db, 'six', { metres: 1500 }, null, now);
    await createPlan(db, 8, '2026-03-02', 'build', now);
    await toggleMatch(db, '2026-03-08', true, now);
    await saveOther(db, 'match', '2026-03-08', 90, 8, now);
    const file = await exportBackup(db);
    const other = new NeuroDB(`aero-other-${n}`);
    await importBackup(other, parseBackup(JSON.stringify(file)));
    expect((await exportBackup(other)).data).toEqual(file.data);

    const { aeroProfile: _a, aeroTests: _b, aeroPlans: _c, aeroLogs: _d, ...old } = file.data;
    expect(parseBackup(JSON.stringify({ ...file, version: 1, data: old })).data.aeroTests).toEqual([]);
    const broken = structuredClone(file) as any;
    broken.data.aeroPlans[0].sessions[0].protocolId = 'constructor';
    expect(() => parseBackup(JSON.stringify(broken))).toThrow('damaged');
    broken.data.aeroPlans = [];
    broken.data.aeroTests[0].value = 'fast';
    expect(() => parseBackup(JSON.stringify(broken))).toThrow('damaged');
    await resetStatistics(db);
    expect([await db.aeroTests.count(), await db.aeroPlans.count(), await db.aeroProfile.count()]).toEqual([0, 0, 1]);
  });
  it('sound stays silent before the first tap', () => expect(() => sound.play('go', 0.2)).not.toThrow());
});
