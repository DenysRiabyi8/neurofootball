import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { shiftDay } from '@/aerobic/core/days';
import { exportBackup, parseBackup } from '@/database/backup';
import { NeuroDB } from '@/database/db';
import { distanceOf, isHard, raceNow, weekCeiling } from '@/progression/core/aerobic';
import { buildPlan, evening, type Input, replay, targetOf, tracksAt } from '@/progression/core/engine';
import { judge, storyOf } from '@/progression/core/explain';
import { anchorForRace, raceSeconds } from '@/progression/core/models';
import { fitTime, muscleOf, partners, shareOf, strengthMinutes, WEEK_SETS } from '@/progression/core/strength';
import { type AerobicTrack, LEVELS, type StrengthTrack, TIMES, type Track } from '@/progression/core/types';
import { validPgChange, validPgSettings, validPgTrack } from '@/progression/core/validate';
import { addTrack, loadRaw, toInput, updateTrack } from '@/progression/service';
import { input, lift, live, run, settings, START } from './athlete';

const plans = (t: Track, p: Partial<Input> = {}) => buildPlan(input([t], p));
const race = (raceMetres: number, p: Partial<AerobicTrack> = {}) => run({ goal: 'race', raceMetres, perWeek: 4, weekMinutes: 200, longest: 70, level: 'trained', ...p });
const runs = (t: Track, p: Partial<Input> = {}) => plans(t, p).days.map((d) => ({ week: d.week, ...d.aerobic!.dose }));

describe('a change of the goal', () => {
  const edited = (x: Input, now: Track): Input => ({ ...x, tracks: x.tracks.map((t) => (t.id === now.id ? now : t)), changes: [...x.changes, { id: 'e', at: x.now + 3_600_000, day: x.today, type: 'edit', trackId: now.id, was: x.tracks.find((t) => t.id === now.id)! }], now: x.now + 7_200_000 });

  it('keeps the strength that was gained and starts the new scheme from it', () => {
    const { x } = live(input([lift({ level: 'new' })]), 60);
    const before = replay(x).strength.squat!;
    const y = edited(x, lift({ level: 'new', goal: 'muscle' }));
    const after = replay(y).strength.squat!;
    expect(after.max).toEqual(before.max);
    expect(after.n).toBe(before.n);
    expect(after.slots).toEqual({});
    const dose = buildPlan(y).days[0]!.strength[0]!.dose;
    expect(dose.range).toEqual([8, 12]);
    expect(dose.load).toBeLessThan(after.max.value);
  });
  it('old records are judged by the old goal', () => {
    const { x } = live(input([lift()]), 40);
    const y = edited(x, lift({ goal: 'power', level: 'high' }));
    expect(tracksAt(y, x.now)).toEqual(x.tracks);
    expect(tracksAt(y, y.now)).toEqual(y.tracks);
  });
  it('keeps the pace and the minutes of the week', () => {
    const { x } = live(input([run()]), 50);
    const before = replay(x).aerobic.run!;
    const after = replay(edited(x, run({ goal: 'race', raceMetres: 21_098 }))).aerobic.run!;
    expect(before.week).toBeGreaterThan(120);
    expect([after.anchor, after.week, after.recent]).toEqual([before.anchor, before.week, before.recent]);
  });
  it('a lower level never leaves a dose above its limit', () => {
    const { x } = live(input([run({ level: 'high', weekMinutes: 300, longest: 90, perWeek: 5 })]), 60);
    const y = edited(x, run({ level: 'new', weekMinutes: 300, longest: 90, perWeek: 5 }));
    for (const v of Object.values(replay(y).aerobic.run!.level)) expect(v).toBeLessThanOrEqual(3);
  });
  it('is written once, and a new target alone is not a new goal', async () => {
    const db = new NeuroDB('goals');
    const t0 = evening(START) - 7 * 3_600_000;
    await addTrack(db, lift(), settings(), t0);
    await updateTrack(db, lift({ target: 120 }), t0 + 1);
    expect(await db.pgChanges.count()).toBe(0);
    await updateTrack(db, lift({ goal: 'muscle', target: 120 }), t0 + 2);
    const [c] = await db.pgChanges.toArray();
    expect(c).toMatchObject({ type: 'edit', was: { goal: 'strength' } });
    expect(toInput(await loadRaw(db), t0 + 3).tracks[0]).toMatchObject({ goal: 'muscle', target: 120 });
    // The copy with the new kind of change can be read back
    expect(parseBackup(JSON.stringify(await exportBackup(db)))).toBeTruthy();
  });
});

describe('the target', () => {
  const verdict = (t: Track, weeks: 4 | 12 | 52 = 12) => {
    const x = input([t], { settings: settings({ weeks }) });
    return targetOf(x, replay(x), t);
  };
  const squat = (target: number | null, p: Partial<StrengthTrack> = {}) => lift({ max: 130, result: { load: 130, reps: 1, rir: 0, sets: 1 }, target, ...p });
  it('answers honestly for 130 → 160 kg', () => {
    expect(verdict(squat(125))!.verdict).toBe('done');
    expect(verdict(squat(133, { level: 'new' }))!.verdict).toBe('real');
    expect(verdict(squat(160), 4)!.verdict).toBe('short');
    expect(verdict(squat(160, { level: 'high' }), 52)!.verdict).toBe('short');
  });
  it('a longer plan and a closer target are never harder', () => {
    const rank = { short: 0, bold: 1, real: 2, done: 3 };
    for (const level of LEVELS) for (const kg of [131, 135, 140, 150, 160, 200]) {
      const at = (w: 4 | 12 | 52, k = kg) => rank[verdict(squat(k, { level }), w)!.verdict];
      expect(at(52)).toBeGreaterThanOrEqual(at(12));
      expect(at(12)).toBeGreaterThanOrEqual(at(4));
      expect(at(12, kg - 1)).toBeGreaterThanOrEqual(at(12));
    }
  });
  it('a race time is compared through the same formula', () => {
    expect(raceSeconds(anchorForRace(5000, 1200), 5000)).toBeCloseTo(1200, 6);
    expect(verdict(race(5000, { target: 1510 }))!.verdict).toBe('done');
    expect(verdict(race(5000, { target: 1470, level: 'new' }))!.verdict).toBe('real');
    expect(verdict(race(5000, { target: 1200 }))).toMatchObject({ verdict: 'short', weeks: null });
  });
  it('is absent when there is nothing to compare', () => {
    expect(verdict(squat(null))).toBeNull();
    expect(verdict(squat(160, { goal: 'maintain' }))).toBeNull();
    expect(verdict(race(5000, { target: 1200, efforts: [] }))).toBeNull();
  });
  it('never changes a load or a pace', () => {
    expect(plans(squat(200)).days).toEqual(plans(squat(null)).days);
    expect(plans(race(10_000, { target: 1800 })).days).toEqual(plans(race(10_000)).days);
  });
});

describe('the distance of a race', () => {
  it('is grouped by how long it takes', () => {
    expect([800, 1500, 5000, 10_000, 21_098, 42_195].map((m) => distanceOf(race(m)))).toEqual(['middle', 'middle', 'five', 'ten', 'half', 'marathon']);
    expect(distanceOf(race(1500, { activity: 'swim' }))).toBe('five');
    expect(distanceOf(run())).toBeNull();
  });
  it('every distance gets its own plan', () => {
    const all = [800, 5000, 10_000, 21_098, 42_195].map((m) => JSON.stringify(runs(race(m)).map(({ type, minutes, work, target }) => [type, minutes, work, target])));
    expect(new Set(all).size).toBe(5);
  });
  it('longer races have more minutes and longer runs, short ones more fast work', () => {
    const sum = (m: number) => {
      const d = runs(race(m));
      return { minutes: d.reduce((a, x) => a + x.minutes, 0), long: Math.max(...d.filter((x) => x.type === 'long').map((x) => x.minutes)), fast: d.filter((x) => x.type === 'vo2' || x.type === 'short').length };
    };
    const [short, long] = [sum(800), sum(42_195)];
    expect(long.minutes).toBeGreaterThan(short.minutes);
    expect(long.long).toBeGreaterThan(short.long);
    expect(short.fast).toBeGreaterThan(long.fast);
    expect(weekCeiling(race(42_195))).toBeGreaterThan(weekCeiling(race(800)));
  });
  it('race pace comes late and from the present result', () => {
    for (const m of [800, 5000, 10_000, 21_098, 42_195]) {
      const t = race(m);
      const pace = runs(t).filter((d) => d.type === 'pace');
      expect(pace.length).toBeGreaterThan(0);
      expect(Math.min(...pace.map((d) => d.week))).toBeGreaterThanOrEqual(7);
      const speed = (m / raceNow(t, replay(input([t])).aerobic.run!.anchor)!) * 3.6;
      for (const d of pace) {
        expect(d.target![0]).toBeGreaterThan(speed * 0.98);
        expect(d.target![1]).toBeLessThan(speed * 1.1);
        // The work is never longer than the race, except short repeats of a middle distance
        if (m >= 5000) expect(d.work!.reps * d.work!.seconds).toBeLessThanOrEqual((m / speed) * 3.6);
      }
    }
  });
  it('without a result or for another goal there is no race pace', () => {
    for (const t of [race(10_000, { efforts: [] }), race(40_000, { activity: 'bike', efforts: [{ seconds: 1200, watts: 220 }] }), run()]) expect(runs(t).some((d) => d.type === 'pace')).toBe(false);
  });
  it('most sessions stay easy', () => {
    for (const m of [800, 5000, 42_195]) for (const level of LEVELS) for (const perWeek of [3, 4, 5, 6] as const) {
      const d = runs(race(m, { level, perWeek }));
      expect(d.filter((x) => isHard(x.type)).length / d.length).toBeLessThanOrEqual(0.5);
    }
  });
  it('says when a marathon plan stays below the study', () => {
    const story = (t: AerobicTrack) => {
      const x = input([t]);
      const s = storyOf(x, buildPlan(x), t);
      return s?.kind === 'aerobic' ? s.far : null;
    };
    expect(story(race(42_195, { weekMinutes: 90, longest: 40, perWeek: 3, level: 'new' }))).toMatchObject({ enough: false, study: { week: 40, longest: 25 } });
    expect(story(race(10_000))).toBeNull();
    // Speed without kilometres is not called realistic
    const thin = race(21_098, { target: 7200, weekMinutes: 90, longest: 40, perWeek: 3, level: 'some' });
    const x = input([thin]);
    expect(judge(x, buildPlan(x), thin)).toMatchObject({ verdict: 'bold', thin: true });
  });
});

describe('sets of one muscle group', () => {
  const front = lift({ id: 'front', exerciseId: 'frontsquat' });
  const bench = lift({ id: 'bench', exerciseId: 'bench', region: 'upper' });
  const own = (muscle?: StrengthTrack['muscle']) => lift({ id: 'own', exerciseId: null, name: 'Press', ...(muscle && { muscle }) });
  it('only exercises for the same muscles share', () => {
    expect(muscleOf(lift())).toBe('front');
    expect(partners(lift(), [lift(), front, bench]).map((t) => t.id)).toEqual(['squat', 'front']);
    expect(shareOf(lift(), [lift(), bench])).toBeNull();
    expect(shareOf(lift(), [lift(), own('front')])).toBe(3);
    // An older own exercise says only legs or upper body, so it keeps its own limit
    expect(shareOf(lift(), [lift(), own()])).toBeNull();
  });
  it('the week never goes over the limit of the group', () => {
    for (const level of LEVELS) for (const a of [1, 2, 3] as const) for (const b of [1, 2, 3] as const) for (const goal of ['strength', 'muscle', 'power'] as const) {
      const x = input([lift({ level, goal, perWeek: a }), { ...front, level, goal, perWeek: b }], { settings: settings({ weeks: 24 }) });
      const week = new Map<number, number>();
      for (const d of buildPlan(x).days) week.set(d.week, (week.get(d.week) ?? 0) + d.strength.reduce((s, e) => s + e.dose.sets, 0));
      expect(Math.max(...week.values())).toBeLessThanOrEqual(WEEK_SETS[level]);
    }
  });
  it('adding another exercise does not rewrite the past', () => {
    const { x } = live(input([lift({ level: 'new' })]), 90, { response: 0, seed: 3 });
    const late = { ...front, createdAt: x.now + 1 };
    expect(replay({ ...x, tracks: [...x.tracks, late] }).strength.squat).toEqual(replay(x).strength.squat);
  });
});

describe('time of one training', () => {
  const four = ['backsquat', 'deadlift', 'bench', 'pullup'].map((id, i) => lift({ id, exerciseId: id as 'bench', level: 'trained', load: id === 'pullup' ? 'belt' : 'bar', region: i < 2 ? 'legs' : 'upper' }));
  it('every session fits', () => {
    for (const sessionMinutes of TIMES) for (const level of LEVELS) {
      for (const t of [run({ level, perWeek: 4, weekMinutes: 300, longest: 100 }), race(42_195, { level, perWeek: 5, weekMinutes: 320 }), race(800, { level })]) {
        for (const d of runs(t, { settings: settings({ sessionMinutes }) })) expect(d.minutes).toBeLessThanOrEqual(sessionMinutes);
      }
      const lifts = four.slice(0, 3).map((t) => ({ ...t, level }));
      for (const d of buildPlan(input(lifts, { settings: settings({ sessionMinutes }) })).days) expect(strengthMinutes(d.strength.map((e) => e.dose))).toBeLessThanOrEqual(sessionMinutes);
    }
  });
  it('sets go away, the weight and the rest stay', () => {
    const full = buildPlan(input(four)).days[0]!;
    const short = buildPlan(input(four, { settings: settings({ sessionMinutes: 45 }) })).days[0]!;
    expect(short.notes).toContain('time');
    expect(short.strength.map((e) => [e.dose.load, e.dose.rest, e.dose.reps])).toEqual(full.strength.map((e) => [e.dose.load, e.dose.rest, e.dose.reps]));
    expect(short.strength.reduce((s, e) => s + e.dose.sets, 0)).toBeLessThan(full.strength.reduce((s, e) => s + e.dose.sets, 0));
    expect(Math.min(...short.strength.map((e) => e.dose.sets))).toBeGreaterThanOrEqual(1);
  });
  it('no limit changes nothing', () => {
    const full = buildPlan(input(four)).days;
    expect(buildPlan(input(four, { settings: settings({ sessionMinutes: null }) })).days).toEqual(full);
    const doses = full[0]!.strength.map((e) => e.dose);
    expect(fitTime(doses, null)).toEqual(doses);
  });
});

describe('rows of older versions', () => {
  it('stay valid without the new fields, wrong values are refused', () => {
    const { target: _, ...old } = lift({ target: null });
    expect(validPgTrack(old)).toBe(true);
    expect(validPgTrack(lift({ target: 160, muscle: 'front' }))).toBe(true);
    expect(validPgTrack({ ...lift(), target: 'x' })).toBe(false);
    expect(validPgTrack({ ...lift(), muscle: 'ear' })).toBe(false);
    expect(validPgSettings(settings())).toBe(true);
    expect(validPgSettings(settings({ sessionMinutes: 45 }))).toBe(true);
    expect(validPgSettings({ ...settings(), sessionMinutes: -5 })).toBe(false);
    const edit = { id: 'e', at: 1, day: shiftDay(START, 1), type: 'edit', trackId: 'squat' };
    expect(validPgChange({ ...edit, was: lift() })).toBe(true);
    expect(validPgChange({ ...edit, was: {} })).toBe(false);
  });
});
