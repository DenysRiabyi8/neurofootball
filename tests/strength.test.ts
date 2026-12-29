import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { daysBetween, shiftDay, weekdayOf } from '@/aerobic/core/days';
import { isMatch, matchDistance } from '@/aerobic/core/plan';
import { createPlan, moveSession, saveAerobicProfile, saveCalendar, toggleMatch } from '@/aerobic/service';
import { exportBackup, importBackup, parseBackup, resetStatistics } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { afterBreak, breakCut, decideLift, decideSession, NEW_LIFT, nextSet } from '@/strength/core/adapt';
import { EXERCISE_IDS, EXERCISES, exerciseFor, optionsFor, suits } from '@/strength/core/exercises';
import { asymmetry, brzycki, epley, estimateMax, flightHeight, reactiveIndex, repsAt, roundLoad, wathan } from '@/strength/core/formulas';
import { liftReadiness } from '@/strength/core/health';
import { buildStrengthPlan, liftFit, phaseOf, strengthMoves } from '@/strength/core/plan';
import { ASSIST, buildSession, loadFor, MAIN, rampFor, sessionMinutes } from '@/strength/core/program';
import { SOURCES } from '@/strength/core/sources';
import { batteryFor, compareStrength, mayGoMax, scoreStrength, STRENGTH_TESTS } from '@/strength/core/tests';
import type { Item, StrengthDraft, StrengthProfile, StrengthTest } from '@/strength/core/types';
import { STRENGTH_TEST_IDS } from '@/strength/core/types';
import { emptyCalendar } from '@/strength/calendar';
import { createStrengthPlan, defaultStrengthProfile, moveStrengthSession, saveDraft, saveStrengthProfile, saveStrengthSession, saveStrengthTest, setChoice } from '@/strength/service';
import { en } from '@/strength/text/en';
import { uk } from '@/strength/text/uk';

const profile = (p: Partial<StrengthProfile> = {}): StrengthProfile => ({ ...defaultStrengthProfile(), experience: 'some', ...p });
const cal = (p = {}) => ({ ...emptyCalendar(), ...p });
const MON = '2027-01-04';

describe('formulas', () => {
  it('estimates the maximum by published equations', () => {
    expect(wathan(100, 1)).toBe(100);
    expect(wathan(100, 5)).toBeCloseTo((100 * 100) / (48.8 + 53.8 * Math.exp(-0.375)), 1);
    expect(epley(100, 10)).toBeCloseTo(133.3, 1);
    expect(brzycki(100, 10)).toBeCloseTo(133.4, 1);
    const e = estimateMax(80, 6)!;
    expect(e.low).toBeLessThanOrEqual(e.value);
    expect(e.high).toBeGreaterThanOrEqual(e.value);
  });
  it('refuses more than ten repetitions and nonsense', () => {
    expect(estimateMax(80, 11)).toBeNull();
    expect(estimateMax(0, 5)).toBeNull();
    expect(estimateMax(80, 0)).toBeNull();
  });
  it('reads repetitions from the published table', () => {
    expect(repsAt(0.8)).toBeCloseTo(9.75);
    expect(repsAt(0.825)).toBeCloseTo((9.75 + 7.15) / 2);
    for (let p = 0.6; p < 0.95; p += 0.01) expect(repsAt(p)).toBeGreaterThan(repsAt(p + 0.01) - 1e-9);
  });
  it('calculates jumps from flight time', () => {
    expect(flightHeight(500)).toBeCloseTo(30.7, 1);
    expect(reactiveIndex(500, 200)).toBeCloseTo(1.53, 1);
    expect(asymmetry(90, 100)).toBe(10);
    expect(roundLoad(81.9, 2.5)).toBe(80);
  });
});

describe('catalogue', () => {
  it('has a text in both languages and known sources for everything', () => {
    for (const id of EXERCISE_IDS) {
      for (const d of [uk, en]) expect(d.exercises[id].how.length).toBeGreaterThan(1);
      expect(EXERCISES[id].sources.every((x) => x in SOURCES)).toBe(true);
      if (EXERCISES[id].load === 'none' && !EXERCISES[id].jump) expect(EXERCISES[id].grow).toBeDefined();
    }
    expect(STRENGTH_TEST_IDS).toHaveLength(19);
    for (const id of STRENGTH_TEST_IDS) {
      for (const d of [uk, en]) expect(d.tests[id].steps.length).toBeGreaterThan(2);
      expect(STRENGTH_TESTS[id].sources.every((x) => x in SOURCES)).toBe(true);
    }
  });
  it('both dictionaries have the same shape', () => {
    const shape = (x: unknown): unknown => (Array.isArray(x) ? x.length : typeof x === 'object' && x ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, shape(v)])) : typeof x);
    const { exercises: a, tests: b, ...restUk } = uk;
    const { exercises: c, tests: d, ...restEn } = en;
    expect(shape(restEn)).toEqual(shape(restUk));
    expect(Object.keys(a)).toEqual(Object.keys(c));
    expect(Object.keys(b)).toEqual(Object.keys(d));
  });
  it('finds an exercise for every slot of a session with any equipment', () => {
    for (const equipment of ['gym', 'dumbbells', 'body'] as const) for (const experience of ['new', 'some', 'trained'] as const) {
      for (const slot of ['squat', 'hinge', 'thrust', 'push', 'pull', 'single', 'ham', 'add', 'calf', 'trunk', 'jumpV', 'jumpH', 'reactive', 'iso'] as const) expect(exerciseFor(slot, profile({ equipment, experience })), `${equipment} ${experience} ${slot}`).not.toBeNull();
    }
  });
  it('keeps barbells and Nordic curls away from beginners', () => {
    const p = profile({ experience: 'new' });
    for (const id of EXERCISE_IDS) if (suits(id, p)) expect(EXERCISES[id].load).not.toBe('bar');
    expect(optionsFor('ham', p)).not.toContain('nordic');
  });
});

describe('tests', () => {
  it('offers three to five tests that fit the equipment', () => {
    for (const equipment of ['gym', 'dumbbells', 'body'] as const) for (const experience of ['new', 'some', 'trained'] as const) {
      const b = batteryFor({ equipment, experience });
      expect(b.length).toBeGreaterThanOrEqual(3);
      expect(b.length).toBeLessThanOrEqual(5);
      expect(b.every((id) => STRENGTH_TESTS[id].equipment.includes(equipment) && !STRENGTH_TESTS[id].device)).toBe(true);
    }
  });
  it('allows a single maximum only to trained adults', () => {
    expect(mayGoMax({ experience: 'trained', youth: false }, 'squat')).toBe(true);
    expect(mayGoMax({ experience: 'trained', youth: true }, 'squat')).toBe(false);
    expect(mayGoMax({ experience: 'some', youth: false }, 'squat')).toBe(false);
    expect(mayGoMax({ experience: 'trained', youth: false }, 'bulgarian')).toBe(false);
  });
  it('scores every kind of input', () => {
    expect(scoreStrength('squat', { load: 100, reps: 1, bodyMass: 80 })).toMatchObject({ value: 100, estimated: false, relative: 1.25 });
    expect(scoreStrength('squat', { load: 100, reps: 5 })!.estimated).toBe(true);
    expect(scoreStrength('pullup', { load: 0, reps: 5, bodyMass: 75 })!.value).toBeGreaterThan(80);
    expect(scoreStrength('pullup', { load: 0, reps: 5 })).toBeNull();
    expect(scoreStrength('cmj', { trials: [30, 33, 36] })!.value).toBe(33);
    expect(scoreStrength('cmj', { mode: 'ms', trials: [500, 500, 500] })!.value).toBeCloseTo(30.7);
    expect(scoreStrength('broad', { trials: [210, 230, 220] })!.value).toBe(230);
    expect(scoreStrength('hop', { left: [150, 160], right: [180, 200] })).toMatchObject({ left: 160, right: 200, asymmetry: 20 });
    expect(scoreStrength('rsi', { drops: [{ box: 30, contact: 200, flight: 500 }, { box: 45, contact: 250, flight: 500 }] })!.bestBox).toBe(30);
    expect(scoreStrength('imtp', { trials: [2400, 2500], bodyMass: 80 })!.relative).toBeCloseTo(31.25);
    expect(scoreStrength('cmj', { trials: [] })).toBeNull();
    expect(scoreStrength('cmj', { trials: [500] })).toBeNull();
    expect(scoreStrength('bulgarian', { load: 20, reps: 1 })).toBeNull();
  });
  it('calls a change real only above the known error', () => {
    const t = (value: number, more: Partial<StrengthTest> = {}): StrengthTest => ({ id: 'a', testId: 'squat', at: 1, day: MON, input: {}, value, unit: 'kg', estimated: false, relative: null, left: null, right: null, asymmetry: null, ...more });
    expect(compareStrength(t(103), t(100)).verdict).toBe('noise');
    expect(compareStrength(t(110), t(100)).verdict).toBe('better');
    expect(compareStrength(t(90), t(100)).verdict).toBe('worse');
    expect(compareStrength(t(107, { estimated: true }), t(100, { estimated: true })).verdict).toBe('noise');
    expect(compareStrength(t(130, { estimated: true }), t(100)).verdict).toBe('unknown');
  });
});

describe('session', () => {
  const lifts = { backsquat: { max: 120, clean: 0, missed: 0 }, trapdead: { max: 150, clean: 0, missed: 0 }, bench: { max: 80, clean: 0, missed: 0 } };
  it('stays inside the recommended ranges', () => {
    for (const phase of ['strength', 'heavy', 'power', 'maintain'] as const) {
      expect(MAIN[phase].pct).toBeGreaterThanOrEqual(0.8);
      // The planned repetitions leave the planned reserve for an average person
      expect(repsAt(MAIN[phase].pct)).toBeGreaterThanOrEqual(MAIN[phase].reps + MAIN[phase].rir[0] - 1);
      expect(repsAt(ASSIST[phase].pct)).toBeGreaterThanOrEqual(ASSIST[phase].reps + ASSIST[phase].rir[0] - 1);
    }
  });
  it('fits the time and always keeps the main lift', () => {
    for (const equipment of ['gym', 'dumbbells', 'body'] as const) for (const experience of ['new', 'some', 'trained'] as const) for (const minutes of [30, 45, 60, 75] as const) for (const template of ['A', 'B', 'C', 'F'] as const) for (const phase of ['tech', 'base', 'strength', 'heavy', 'power', 'maintain'] as const) {
      const { items } = buildSession(template, phase, profile({ equipment, experience, minutes, lifts, volume: 2 }));
      expect(items.some((i) => i.main)).toBe(true);
      expect(items.length).toBeGreaterThanOrEqual(2);
      if (items.length > 2) expect(sessionMinutes(items)).toBeLessThanOrEqual(minutes);
      expect(new Set(items.map((i) => i.exerciseId)).size).toBe(items.length);
      for (const i of items) if (EXERCISES[i.exerciseId].jump) expect(i.exerciseId === 'pogo' ? 0 : i.sets * i.reps).toBeLessThanOrEqual(24);
    }
  });
  it('never rounds a load above the prescription', () => {
    expect(loadFor('backsquat', 0.825, profile({ lifts }))).toBe(97.5);
    expect(loadFor('frontsquat', 0.8, profile({ lifts }))).toBeNull();
    expect(loadFor('pullup', 0.8, profile({ bodyMass: 80, lifts: { pullup: { max: 90, clean: 0, missed: 0 } } }))).toBe(0);
    expect(rampFor(100, 2.5)).toEqual([[50, 8], [70, 5], [85, 2]]);
  });
  it('halves the sets of a light session but not the weight', () => {
    const p = profile({ lifts, minutes: 75 });
    const full = buildSession('A', 'strength', p).items.find((i) => i.main)!;
    const light = buildSession('A', 'strength', p, { light: true }).items.find((i) => i.main)!;
    expect(light.sets).toBeLessThan(full.sets);
    expect(light.load).toBe(full.load);
  });
  it('drops Nordic curls close to a match and an exercise that hurt', () => {
    const p = profile({ lifts, minutes: 75 });
    expect(buildSession('A', 'base', p).items.some((i) => i.exerciseId === 'nordic')).toBe(true);
    expect(buildSession('A', 'base', p, { noEccentric: true }).items.some((i) => i.exerciseId === 'nordic')).toBe(false);
    const hurt = profile({ minutes: 75, lifts: { ...lifts, backsquat: { ...lifts.backsquat, blocked: true } } });
    expect(buildSession('A', 'base', hurt).items.some((i) => i.exerciseId === 'backsquat')).toBe(false);
  });
});

describe('program', () => {
  const runs = [{ day: shiftDay(MON, 1), kind: 'key' as const }, { day: shiftDay(MON, 4), kind: 'key' as const }, { day: shiftDay(MON, 12), kind: 'test' as const }];
  it('respects matches, spacing and the calendar in every combination', () => {
    let count = 0;
    for (const weeks of [4, 6, 8, 12] as const) for (const perWeek of [1, 2, 3] as const) for (const matchWeekday of [null, 0, 3, 6] as const) for (const extra of [false, true]) for (const teamDays of [[], [2, 4], [1, 2, 3, 4, 5]] as const) for (const experience of ['new', 'some', 'trained'] as const) for (const days of [[1, 3, 5], [0, 1, 2, 3, 4, 5, 6], [2, 6]] as const) {
      const c = cal({ matchWeekday, teamDays: [...teamDays], matches: extra ? { [shiftDay(MON, 9)]: true } : {} });
      const p = profile({ perWeek, experience, days: [...days] });
      const plan = buildStrengthPlan({ id: 'p', createdAt: 0, start: MON, weeks, profile: p, calendar: c, runs, today: MON });
      const all = plan.sessions;
      expect(plan.weekNotes).toHaveLength(weeks);
      expect(new Set(all.map((s) => s.id)).size).toBe(all.length);
      all.forEach((s, i) => {
        const { since, to } = matchDistance(c, s.day);
        expect(isMatch(c, s.day)).toBe(false);
        expect(since === null || since >= 3).toBe(true);
        expect(to === null || to >= 2).toBe(true);
        if (to === 2) expect(s.light).toBe(true);
        if (to !== null && to <= 3) expect(s.noEccentric).toBe(true);
        expect(days as readonly number[]).toContain(weekdayOf(s.day));
        expect(runs.some((r) => r.kind === 'test' && r.day === s.day)).toBe(false);
        if (i) expect(daysBetween(all[i - 1]!.day, s.day)).toBeGreaterThanOrEqual(2);
      });
      for (let w = 1; w <= weeks; w++) expect(all.filter((s) => s.week === w).length).toBeLessThanOrEqual(perWeek);
      count++;
    }
    expect(count).toBe(2592);
  }, 20_000);
  it('goes from learning or base to heavy or fast work', () => {
    const list = (goal: 'strength' | 'power', e: 'new' | 'some') => Array.from({ length: 12 }, (_, i) => phaseOf(i + 1, 12, goal, e));
    expect(new Set(list('strength', 'some'))).toEqual(new Set(['base', 'strength', 'heavy']));
    expect(list('power', 'some').at(-1)).toBe('power');
    expect(list('power', 'new').slice(0, 2)).toEqual(['tech', 'tech']);
    expect(list('power', 'new')).not.toContain('power');
  });
  it('prefers days without intervals', () => {
    const plan = buildStrengthPlan({ id: 'p', createdAt: 0, start: MON, weeks: 4, profile: profile({ days: [0, 1, 2, 3, 4, 5, 6] }), calendar: cal(), runs, today: MON });
    const first = plan.sessions.filter((s) => s.week === 1).map((s) => s.day);
    expect(first).not.toContain(runs[0]!.day);
    expect(first).not.toContain(runs[1]!.day);
  });
  it('offers only allowed days for moving', () => {
    const c = cal({ matchWeekday: 6 });
    const plan = buildStrengthPlan({ id: 'p', createdAt: 0, start: MON, weeks: 4, profile: profile(), calendar: c, runs: [], today: MON });
    const s = plan.sessions[1]!;
    for (const d of strengthMoves(plan, s, c, [], MON)) {
      expect(liftFit(c, d)).toBeGreaterThan(0);
      expect(plan.sessions.filter((x) => x.id !== s.id).every((x) => Math.abs(daysBetween(x.day, d)) >= 2)).toBe(true);
    }
  });
});

describe('correction', () => {
  const item = (p: Partial<Item> = {}): Item => ({ slot: 'squat', exerciseId: 'backsquat', sets: 3, reps: 5, unit: 'reps', rir: [2, 3], pct: 0.825, load: 97.5, rest: 180, main: true, ...p });
  const p = (clean = 0, missed = 0, more: Partial<StrengthProfile> = {}) => profile({ lifts: { backsquat: { max: 120, clean, missed } }, ...more });
  const sets = (load: number | null, reps: number, rir: number, n = 3) => Array.from({ length: n }, () => ({ load, reps, rir }));
  const nextLoad = (x: ReturnType<typeof decideLift>) => loadFor('backsquat', 0.825, profile({ lifts: { backsquat: x.state } }));

  it('adds weight after two full sessions, not after one', () => {
    const one = decideLift(item(), sets(97.5, 5, 2), false, p(), false);
    expect(one.decision).toMatchObject({ action: 'keep', reason: 'firstClean' });
    const two = decideLift(item(), sets(97.5, 5, 2), false, p(one.state.clean), false);
    expect(two.decision).toMatchObject({ action: 'up', reason: 'twoClean', to: 100 });
    expect(nextLoad(two)).toBe(100);
  });
  it('adds weight at once when it was too easy', () => expect(decideLift(item(), sets(97.5, 5, 5), false, p(), false).decision).toMatchObject({ action: 'up', reason: 'reserveHigh' }));
  it('the promised weight is the weight of the next session', () => {
    for (const max of [30, 41, 57.3, 83, 120, 181]) for (const step of [1, 2.5, 5] as const) for (const [reps, rir, clean, missed] of [[5, 5, 0, 0], [5, 2, 1, 0], [5, 0, 0, 0], [3, 1, 0, 0], [3, 1, 0, 1]] as const) {
      const base = profile({ step, lifts: { backsquat: { max, clean, missed } } });
      const load = loadFor('backsquat', 0.825, base)!;
      const { decision, state } = decideLift(item({ load }), sets(load, reps, rir), false, base, false);
      if (decision.action === 'keep') continue;
      expect(loadFor('backsquat', 0.825, { ...base, lifts: { backsquat: state } }), `${max} ${step} ${decision.reason}`).toBe(decision.to);
      if (decision.action === 'up') expect(decision.to! / load).toBeLessThanOrEqual(Math.max(1.1, (load + step) / load) + 1e-9);
      if (decision.action === 'down') expect(decision.to!).toBeLessThanOrEqual(load);
    }
  });
  it('takes weight off after misses and near failure', () => {
    expect(decideLift(item(), sets(97.5, 3, 0), false, p(), false).decision).toMatchObject({ action: 'down', reason: 'missedMany' });
    const few = [...sets(97.5, 5, 1, 2), { load: 97.5, reps: 4, rir: 0 }];
    expect(decideLift(item(), few, false, p(), false).decision).toMatchObject({ action: 'keep', reason: 'missed' });
    expect(decideLift(item(), few, false, p(0, 1), false).decision).toMatchObject({ action: 'down', reason: 'missedTwice' });
    expect(decideLift(item(), sets(97.5, 5, 0), false, p(), false).decision).toMatchObject({ action: 'down', reason: 'toFailure' });
    expect(decideLift(item(), [{ load: 97.5, reps: 5, rir: 0 }, ...sets(90, 5, 2, 2)], false, p(), false).decision).toMatchObject({ action: 'down', reason: 'lowered', to: 90 });
  });
  it('a light session and the maintenance goal do not add weight', () => {
    expect(decideLift(item(), sets(97.5, 5, 5), false, p(1), true).decision.reason).toBe('light');
    expect(decideLift(item(), sets(97.5, 5, 3), false, p(1, 0, { goal: 'maintain' }), false).decision.reason).toBe('maintain');
  });
  it('pain blocks the exercise and never adds load', () => {
    const x = decideLift(item(), sets(97.5, 5, 5), true, p(1), false);
    expect(x.decision.action).toBe('pain');
    expect(x.state.blocked).toBe(true);
  });
  it('finds the first working weight from what was lifted', () => {
    const { decision, state } = decideLift(item({ load: null }), sets(80, 5, 3), false, profile(), false);
    expect(decision.action).toBe('start');
    expect(state.max).toBeCloseTo(wathan(80, 8)!, 1);
    expect(nextLoad({ decision, state })).toBe(decision.to);
  });
  it('grows repetitions first and then offers a harder exercise', () => {
    const it2 = item({ slot: 'ham', exerciseId: 'slider', reps: 10, load: null, pct: null, sets: 2 });
    const done = sets(null, 10, 3, 2);
    expect(decideLift(it2, done, false, profile({ lifts: { slider: { ...NEW_LIFT, clean: 1, amount: 10 } } }), false).decision).toMatchObject({ action: 'harder', next: 'nordic' });
    expect(decideLift(it2, done, false, profile({ experience: 'new', lifts: { slider: { ...NEW_LIFT, clean: 1, amount: 10 } } }), false).decision.action).toBe('keep');
  });
  it('small dumbbells wait until the next one is possible', () => {
    const base = profile({ equipment: 'dumbbells', experience: 'new' });
    let lifts: StrengthProfile['lifts'] = { goblet: { max: 8 / 0.65 + 0.05, clean: 0, missed: 0 } };
    const seen: number[] = [];
    for (let i = 0; i < 16; i++) {
      const load = loadFor('goblet', 0.65, { ...base, lifts })!;
      seen.push(load);
      const { state } = decideLift(item({ exerciseId: 'goblet', reps: 10, rir: [4, 5], pct: 0.65, load }), sets(load, 10, 4), false, { ...base, lifts }, false);
      lifts = { goblet: state };
    }
    expect(seen.at(-1)).toBeGreaterThan(8);
    seen.forEach((x, i) => i && expect(x - seen[i - 1]!).toBeLessThanOrEqual(1));
  });
  it('suggests the next set', () => {
    expect(nextSet(item(), { load: 97.5, reps: 4, rir: 0 }, 2.5)).toEqual({ load: 92.5, why: 'lighter' });
    expect(nextSet(item(), { load: 97.5, reps: 5, rir: 2 }, 2.5)).toBeNull();
    expect(nextSet(item(), { load: 97.5, reps: 5, rir: 6 }, 2.5)?.why).toBe('heavier');
  });
  it('changes the volume by the whole session', () => {
    const o = { planned: 12, done: 12, rpe: 6, light: false, fatigue: 4, wellbeing: 4, recovery: 4, symptoms: [] };
    const s = { volume: 1 as const, cleanSessions: 0, experience: 'some' as const, goal: 'strength' as const };
    expect(decideSession(o, s, false).decision.action).toBe('keep');
    expect(decideSession({ ...o, rpe: 10 }, s, false).decision).toMatchObject({ action: 'down', to: 0 });
    expect(decideSession({ ...o, rpe: 10 }, s, true).decision.action).toBe('easy');
    expect(decideSession({ ...o, symptoms: ['chest'] }, s, false).decision.action).toBe('pause');
    expect(decideSession(o, { ...s, volume: 0, cleanSessions: 1 }, false).decision).toMatchObject({ action: 'restore', to: 1 });
    expect(decideSession(o, { ...s, cleanSessions: 9 }, false).decision.to).toBe(1);
    expect(decideSession(o, { ...s, experience: 'trained', cleanSessions: 3 }, false).decision.to).toBe(2);
  });
  it('holds the weights for three weeks without training', () => {
    expect(breakCut(MON, shiftDay(MON, 21))).toBe(1);
    expect(breakCut(MON, shiftDay(MON, 22))).toBe(0.95);
    expect(breakCut(MON, shiftDay(MON, 400))).toBe(0.8);
    expect(afterBreak({ backsquat: { max: 100, clean: 1, missed: 0 } }, 0.9).backsquat).toMatchObject({ max: 90, clean: 0 });
  });
  it('sends red flags to a doctor and shortens bad days', () => {
    const r = { sleep: 4, fatigue: 4, legs: 4, mood: 4, symptoms: [] } as Parameters<typeof liftReadiness>[0];
    const c = { sinceMatch: null, toMatch: null, sinceLift: null, yesterdayRpe: 0 };
    expect(liftReadiness(r, c).level).toBe('go');
    expect(liftReadiness({ ...r, symptoms: ['chest'] }, c).level).toBe('stop');
    expect(liftReadiness({ ...r, symptoms: ['pain'] }, c).level).toBe('rest');
    expect(liftReadiness(r, { ...c, toMatch: 0 }).level).toBe('rest');
    expect(liftReadiness(r, { ...c, toMatch: 1 }).level).toBe('light');
    expect(liftReadiness({ ...r, sleep: 1, legs: 1 }, c)).toMatchObject({ level: 'light', cut: 0.9 });
  });
});

describe('storage', () => {
  let db: NeuroDB;
  const now = new Date(2027, 0, 4, 10).getTime();
  const day = 86_400_000;
  let n = 0;
  beforeEach(async () => {
    db = new NeuroDB(`strength-${n++}`);
    await saveStrengthProfile(db, { experience: 'some', days: [0, 1, 2, 3, 4, 5, 6], perWeek: 2, bodyMass: 80 }, now);
  });
  const draftOf = (items: Item[], more: Partial<StrengthDraft['meta']> = {}): StrengthDraft => ({ id: 'me', startedAt: now, items, done: items.map((i) => Array.from({ length: i.sets }, () => ({ load: i.load ?? (EXERCISES[i.exerciseId].load === 'none' ? null : 40), reps: i.reps, rir: i.rir ? i.rir[0] : null }))), pain: items.map(() => false), index: 0, meta: { template: 'A', phase: 'base', light: false, ...more } });
  const report = { minutes: 55, rpe: 6, fatigue: 4 as const, wellbeing: 4 as const, recovery: 4 as const, symptoms: [] };

  it('a match added on either side moves strength away', async () => {
    const plan = await createStrengthPlan(db, 4, MON, 'strength', now);
    const target = plan.sessions[1]!.day;
    await toggleMatch(db, target, true, now);
    const next = (await db.strPlans.toArray())[0]!;
    for (const s of next.sessions) {
      const gap = daysBetween(target, s.day);
      expect(gap <= -2 || gap >= 3).toBe(true);
    }
  });
  it('a new running program lays strength out again around intervals', async () => {
    await createStrengthPlan(db, 4, MON, 'strength', now);
    await saveAerobicProfile(db, { experience: 'some', days: [1, 4] }, now);
    const running = await createPlan(db, 4, MON, 'build', now);
    const strength = (await db.strPlans.toArray())[0]!;
    const hard = new Set(running.sessions.filter((s) => s.kind !== 'easy').map((s) => s.day));
    expect(strength.sessions.filter((s) => s.week === 1).some((s) => hard.has(s.day))).toBe(false);
    const key = running.sessions.find((s) => s.kind === 'key')!;
    const free = strength.sessions[1]!.day;
    await moveSession(db, running.id, key.id, free, now);
    expect((await db.strPlans.toArray())[0]!.sessions.find((s) => s.day === free)?.notes ?? ['withRun']).toContain('withRun');
  });
  it('a session moved by hand stays there after other changes', async () => {
    const plan = await createStrengthPlan(db, 4, MON, 'strength', now);
    const s = plan.sessions[2]!;
    const to = strengthMoves(plan, s, cal(), [], MON)[0]!;
    await moveStrengthSession(db, s.id, to);
    await saveCalendar(db, { teamDays: [2] }, now);
    expect((await db.strPlans.toArray())[0]!.sessions.some((x) => x.id === s.id && x.day === to)).toBe(true);
  });
  it('saves a session, sets weights and marks the plan', async () => {
    const plan = await createStrengthPlan(db, 4, MON, 'strength', now);
    const p = (await db.strProfile.get('me'))!;
    const { items } = buildSession('A', 'base', p);
    const d = draftOf(items, { planId: plan.id, plannedId: plan.sessions[0]!.id });
    await saveDraft(db, d);
    const log = await saveStrengthSession(db, d, report, now);
    const after = (await db.strProfile.get('me'))!;
    expect(after.lifts.backsquat?.max).toBeGreaterThan(40);
    expect(log.tonnage).toBeGreaterThan(0);
    expect(log.load).toBe(330);
    expect(await db.strDraft.count()).toBe(0);
    const again = buildSession('A', 'base', after).items.find((i) => i.exerciseId === 'backsquat')!;
    expect(again.load).toBe(log.items.find((i) => i.exerciseId === 'backsquat')!.decision.to);
  });
  it('symptoms pause both sections', async () => {
    const { items } = buildSession('A', 'base', (await db.strProfile.get('me'))!);
    await saveStrengthSession(db, draftOf(items), { ...report, symptoms: ['dizzy'] }, now);
    expect((await db.aeroProfile.get('me'))?.hold).toBe(true);
  });
  it('pain in one exercise replaces it and does not count as missed work', async () => {
    const { items } = buildSession('A', 'base', (await db.strProfile.get('me'))!);
    const d = draftOf(items);
    const at = items.findIndex((i) => i.exerciseId === 'backsquat');
    d.pain[at] = true;
    d.done[at] = [];
    const log = await saveStrengthSession(db, d, report, now);
    expect(log.decision.action).toBe('keep');
    const p = (await db.strProfile.get('me'))!;
    expect(exerciseFor('squat', p)).not.toBe('backsquat');
    await setChoice(db, 'squat', 'backsquat');
    expect(exerciseFor('squat', (await db.strProfile.get('me'))!)).toBe('backsquat');
  });
  it('a test sets the weight of its own exercise only', async () => {
    await saveStrengthTest(db, 'squat', { load: 100, reps: 5, bodyMass: 80 }, now);
    const { lifts } = (await db.strProfile.get('me'))!;
    expect(lifts.backsquat?.max).toBeCloseTo(wathan(100, 5)!);
    expect(lifts.frontsquat).toBeUndefined();
  });
  it('a copy goes out and comes back, older copies open, damaged ones do not', async () => {
    await createStrengthPlan(db, 6, MON, 'power', now);
    await saveStrengthTest(db, 'hop', { left: [150], right: [160] }, now);
    const { items } = buildSession('B', 'base', (await db.strProfile.get('me'))!);
    await saveStrengthSession(db, draftOf(items), report, now + day);
    const text = JSON.stringify(await exportBackup(db));
    const other = new NeuroDB(`strength-copy-${n}`);
    await importBackup(other, parseBackup(text));
    expect(await other.strLogs.toArray()).toEqual(await db.strLogs.toArray());
    expect(await other.strPlans.toArray()).toEqual(await db.strPlans.toArray());
    const v2 = JSON.parse(text);
    v2.version = 2;
    for (const t of ['strProfile', 'strTests', 'strPlans', 'strLogs']) delete v2.data[t];
    expect(parseBackup(JSON.stringify(v2)).data.strLogs).toEqual([]);
    const bad = JSON.parse(text);
    bad.data.strLogs[0].items[0].exerciseId = 'constructor';
    expect(() => parseBackup(JSON.stringify(bad))).toThrow('damaged');
  });
  it('reset clears the history and the weights but keeps the settings', async () => {
    await saveStrengthTest(db, 'squat', { load: 100, reps: 5 }, now);
    await resetStatistics(db);
    const p = (await db.strProfile.get('me'))!;
    expect(p.lifts).toEqual({});
    expect(p.bodyMass).toBe(80);
    expect(await db.strTests.count()).toBe(0);
  });
});
