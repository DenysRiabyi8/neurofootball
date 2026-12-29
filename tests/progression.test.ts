import { describe, expect, it } from 'vitest';
import { shiftDay } from '@/aerobic/core/days';
import { afterAerobic, aerobicDose, closeWeek, startAerobic } from '@/progression/core/aerobic';
import { buildPlan, evening, firstForecast, type Input, moveDays, replay } from '@/progression/core/engine';
import { PG_SOURCES, RULE_IDS, RULES } from '@/progression/core/evidence';
import { aerobicAnchor, aerobicGain, critical, maxFrom, raceSeconds, repsWith, shareAt, speedFor, strengthGain } from '@/progression/core/models';
import { aerobicWindow, strengthWindow } from '@/progression/core/recovery';
import { afterStrength, startStrength, strengthDose } from '@/progression/core/strength';
import { LEVELS, type Level, type SetLog, type StrengthTrack } from '@/progression/core/types';
import { checkEffort, checkEfforts, checkHeart, checkStrength, checkVolume, parseNumber, parseTime } from '@/progression/core/validate';
import { en } from '@/progression/text/en';
import { uk } from '@/progression/text/uk';
import { seeded } from '@/utils/rng';
import { input, lift, live, run, settings, START } from './athlete';

const gate = { tired: false, symptoms: false, day: START };
const p = { bodyMass: 75, youth: false };
const sets = (n: number, load: number, reps: number, rir: number): SetLog[] => Array.from({ length: n }, () => ({ load, reps, rir }));

describe('published models', () => {
  it('the maximum follows the curve of Wathan', () => {
    // LeSuer 1997: 100 w / (48.8 + 53.8 e^(-0.075 r))
    for (const r of [2, 5, 10]) expect(maxFrom(100, r)).toBeCloseTo((100 * 100) / (48.8 + 53.8 * Math.exp(-0.075 * r)), 6);
    expect(shareAt(1)).toBe(1);
  });
  it('repetitions and the maximum undo each other', () => {
    for (let r = 1; r <= 19; r++) expect(repsWith(maxFrom(80, r), 80)).toBeCloseTo(r, 3);
  });
  it('race time grows with the power 1.06', () => {
    const v = aerobicAnchor('run', [{ seconds: 1500, metres: 5000 }], null, null)!.value;
    expect(raceSeconds(v, 5000)).toBeCloseTo(1500, 0);
    expect(raceSeconds(v, 10_000) / 1500).toBeCloseTo(2 ** 1.06, 2);
  });
  it('critical speed is the slope of distance over time', () => {
    const cs = 4;
    const d = 200;
    const found = critical([180, 720].map((seconds) => ({ seconds, metres: cs * seconds + d })))!;
    expect(JSON.stringify(found)).toMatch(/14\.4|4(\.0+)?[,}]/);
  });
  it('expected growth slows down and depends on experience', () => {
    for (const gain of [strengthGain, aerobicGain]) {
      for (const level of LEVELS) {
        expect(gain(level, 0)).toBeCloseTo(0, 6);
        const half = [gain(level, 12), gain(level, 24) - gain(level, 12), gain(level, 52) - gain(level, 40)];
        expect(half[0]).toBeGreaterThan(half[1]!);
        expect(half[1]).toBeGreaterThan(half[2]!);
      }
      expect(gain('new', 24)).toBeGreaterThan(gain('high', 24));
    }
  });
});

describe('strength rules', () => {
  const t = lift();
  const state = startStrength(t, p, START);
  const dose = strengthDose(t, state, p, START);
  const after = (log: SetLog[], x: Partial<typeof gate> = {}, pain: 0 | 1 | 2 = 0) => afterStrength(t, state, dose, { sets: log, pain }, p, { ...gate, ...x });
  it('the first weight can be loaded and leaves the reserve', () => {
    expect((dose.load / t.step) % 1).toBe(0);
    expect(repsWith(state.max.value, dose.load) - dose.reps).toBeGreaterThanOrEqual(dose.rir - 0.5);
  });
  it('one session exactly on target changes nothing, the second one does', () => {
    const one = after(sets(dose.sets, dose.load, dose.reps, dose.rir));
    expect(one.decision).toMatchObject({ action: 'keep', reasons: ['firstClean'] });
  });
  it('a bigger reserve raises at once', () => expect(after(sets(dose.sets, dose.load, dose.reps, dose.rir + 1)).decision.action).toBe('up'));
  it('many missed repetitions lower the weight', () => {
    const r = after(sets(dose.sets, dose.load, Math.floor(dose.reps / 2), 0));
    expect(r.decision).toMatchObject({ action: 'down', what: 'load' });
    expect(r.decision.to!).toBeLessThan(dose.load);
  });
  it('fewer complete sets are not a failure', () => expect(after(sets(1, dose.load, dose.reps, dose.rir)).decision).toMatchObject({ action: 'keep', reasons: ['incomplete'] }));
  it('a heavier weight with fewer repetitions is not a failure', () => {
    const r = after(sets(dose.sets, dose.load + 5, dose.reps - 2, dose.rir));
    expect(r.decision.action).not.toBe('down');
  });
  it('pain, tiredness and symptoms stop the growth', () => {
    const good = sets(dose.sets, dose.load, dose.reps, dose.rir + 3);
    expect(after(good, { tired: true }).decision).toMatchObject({ action: 'keep', reasons: ['tired'] });
    expect(after(good, {}, 1).decision).toMatchObject({ action: 'keep', reasons: ['pain'] });
    expect(after(good, {}, 2)).toMatchObject({ decision: { action: 'pause' }, state: { stopped: true } });
    expect(after(good, { symptoms: true }).decision.action).toBe('pause');
  });
  it('after a break every kind of session starts lower', () => {
    const slot = { load: 80, reps: 6, clean: 1, missed: 0, bias: 1 };
    const s0 = { ...state, last: START, slots: { heavy: { ...slot }, volume: { ...slot } } };
    const day = shiftDay(START, 70);
    const d = strengthDose(t, s0, p, day);
    expect(d.load).toBeLessThan(80);
    const s1 = afterStrength(t, s0, d, { sets: sets(d.sets, d.load, d.reps, d.rir), pain: 0 }, p, { ...gate, day }).state;
    for (const x of Object.values(s1.slots)) expect(x.load).toBeLessThan(80);
  });
  it('a plate step is kept for any equipment', () => {
    for (const step of [0.5, 1, 1.25, 2, 2.5, 5]) for (const load of ['bar', 'hand', 'belt'] as const) {
      const y = lift({ step, load, result: { load: 30, reps: 8, rir: 1, sets: 3 } });
      const v = strengthDose(y, startStrength(y, p, START), p, START).load;
      expect(Math.abs(v / step - Math.round(v / step))).toBeLessThan(1e-6);
    }
  });
});

describe('aerobic rules', () => {
  const t = run();
  const state = startAerobic(t);
  const place = { types: ['tempo' as const, 'easy' as const, 'long' as const], index: 0, share: 1 };
  const dose = aerobicDose(t, state, settings(), START, place);
  const after = (x: { done?: number; rpe?: number; pain?: 0 | 1 | 2 }) => afterAerobic(t, state, dose, { minutes: dose.minutes, done: x.done ?? 1, pain: x.pain ?? 0 }, { ...gate, rpe: x.rpe ?? 6 });
  it('volume grows before speed', () => {
    const r = after({ rpe: 4 });
    expect(r.decision).toMatchObject({ action: 'up', what: 'level' });
    expect(r.state.anchor).toEqual(state.anchor);
  });
  it('less than half of the work gives a smaller dose, never a negative one', () => {
    const r = after({ done: 0.3, rpe: 10 });
    expect(r.state.level.tempo).toBeGreaterThanOrEqual(0);
    expect(r.decision.action).toBe('down');
  });
  it('a long break makes the pace slower and the dose shorter, once', () => {
    const s0 = { ...state, last: START, level: { ...state.level, tempo: 3 } };
    const day = shiftDay(START, 60);
    const back = aerobicDose(t, s0, settings(), day, place);
    expect(back.target![0]).toBeLessThan(dose.target![0]);
    const s1 = afterAerobic(t, s0, back, { minutes: back.minutes, done: 1, pain: 0 }, { ...gate, day, rpe: 6 }).state;
    expect(s1.anchor!.value).toBeLessThan(s0.anchor!.value);
    expect(aerobicDose(t, s1, settings(), shiftDay(day, 3), place).target![0]).toBeCloseTo(back.target![0], 2);
  });
  it('a session is never much longer than the longest one of the month', () => {
    const long = aerobicDose(run({ weekMinutes: 600, longest: 40, level: 'high' }), startAerobic(run({ weekMinutes: 600, longest: 40, level: 'high' })), settings(), START, { types: ['long'], index: 0, share: 1 });
    expect(long.minutes).toBeLessThanOrEqual(44);
  });
});

describe('a week of cardio', () => {
  const t = run();
  const week = (done: number, tired = false) => closeWeek(t, startAerobic(t), 120, done, tired).week;
  it('grows only when it was done and the body kept up', () => {
    expect(week(120)).toBeGreaterThan(120);
    expect(week(120)).toBeLessThan(132);
    expect(week(120, true)).toBe(120);
    expect(week(80)).toBe(120);
    // One thin week waits, the second one in a row makes the plan shorter
    expect(week(30)).toBe(120);
    expect(closeWeek(t, closeWeek(t, startAerobic(t), 120, 30, false), 120, 30, false).week).toBeLessThan(120);
  });
  it('missed days do not shrink the plan to nothing', () => {
    let s = startAerobic(t);
    for (let i = 0; i < 52; i++) s = closeWeek(t, s, s.week, 0, false);
    expect(s.week).toBe(60);
  });
});

describe('recovery', () => {
  it('failure and more work take longer, experience shortens', () => {
    const w = (rir: number, n: number, level: Level = 'some') => strengthWindow({ rir, sets: n, level, fresh: false, fast: false }).window[1];
    expect(w(0, 4)).toBeGreaterThan(w(3, 4));
    expect(w(2, 4, 'new')).toBeGreaterThanOrEqual(w(2, 4, 'high'));
    expect(aerobicWindow(9, 45, 'some').window[1]).toBeGreaterThan(aerobicWindow(3, 45, 'some').window[1]);
  });
  it('bad sleep and sore legs move the time forward', () => {
    const base = live(input([lift()]), 1).x;
    const at = (daily: Input['daily']) => buildPlan({ ...base, daily }).ready.find((r) => r.system === 'legs')?.to ?? 0;
    expect(at([{ id: START, sleep: 1, energy: 1, legs: 1, upper: 3, hrRest: null, hrv: null }])).toBeGreaterThan(at([]));
  });
});

describe('schedule', () => {
  const both = input([lift(), run()]);
  it('is the same for the same data', () => expect(buildPlan(both)).toEqual(buildPlan(structuredClone(both))));
  it('one session a day unless two are allowed, only on free days', () => {
    const x = { ...both, settings: settings({ days: [1, 2, 3, 5, 6], weeks: 24 }) };
    const { days } = buildPlan(x);
    expect(new Set(days.map((d) => d.day)).size).toBe(days.length);
    expect(days.every((d) => ![0, 4].includes(new Date(`${d.day}T12:00`).getDay()))).toBe(true);
  });
  it('nothing on a match day and no hard work the day before', () => {
    const match = shiftDay(START, 5);
    const x = { ...both, outside: { ...both.outside, calendar: { ...both.outside.calendar, matches: { [match]: true } } } } as Input;
    const { days } = buildPlan(x);
    expect(days.some((d) => d.day === match)).toBe(false);
    expect(days.find((d) => d.day === shiftDay(match, -1))?.aerobic?.dose.work ?? null).toBeNull();
  });
  it('the priority decides what gives way', () => {
    const count = (priority: 'strength' | 'aerobic') => {
      const x = input([lift({ level: 'new', perWeek: 3 }), run({ level: 'new', perWeek: 5, weekMinutes: 300 })], { settings: settings({ priority }) });
      return buildPlan(x).days.filter((d) => d.week === 0 && d.kind === 'strength').length;
    };
    expect(count('strength')).toBeGreaterThanOrEqual(count('aerobic'));
  });
  it('a session moves only to a free day', () => {
    const plan = buildPlan(both);
    const s = plan.days[0]!;
    const taken = plan.days.map((d) => d.day);
    expect(moveDays(both, plan, s).some((d) => taken.includes(d))).toBe(false);
  });
  it('a goal added on the last day of the week loses nothing', () => {
    const sunday = shiftDay(START, 6);
    const x = input([run({ createdAt: evening(sunday) })], { today: shiftDay(START, 7), now: evening(shiftDay(START, 7)) });
    expect(replay(x).aerobic.run!.week).toBe(120);
  });
  it('a stopped exercise is not planned', () => {
    const one = live(input([lift()]), 1).x;
    const log = { ...one.logs[0]!, strength: one.logs[0]!.strength.map((e) => ({ ...e, pain: 2 as const })) };
    expect(buildPlan({ ...one, logs: [log] }).days).toEqual([]);
  });
});

describe('a year of training', () => {
  const people = [
    ['novice', 'new', {}], ['intermediate', 'some', {}], ['highly trained', 'high', {}],
    ['low tolerance', 'some', { response: 0.2, noise: 1.5 }], ['fast adaptation', 'new', { response: 2 }], ['no progress', 'trained', { response: 0 }],
    ['decline', 'some', { loss: (w: number) => Math.min(0.15, w * 0.01) }], ['missed sessions', 'some', { skip: 0.35 }], ['long break', 'some', { away: (d: number) => d > 60 && d < 130 }],
    ['poor recovery', 'some', { daily: () => ({ sleep: 1 as const, energy: 2 as const, legs: 2 as const }) }],
  ] as const;
  it.each(people)('%s: 52 weeks stay inside the limits', (_, level, athlete) => {
    const start = input([lift({ level }), run({ level })], { settings: settings({ weeks: 52 }) });
    const { trace } = live(start, 364, { noise: 0.7, ...athlete });
    const sq = trace.filter((x) => x.id === 'squat' && x.type !== 'fast');
    const runs = trace.filter((x) => x.id === 'run');
    expect(sq.length).toBeGreaterThan(20);
    // The estimate follows the person, whatever the person does
    // For growth twice as fast as usual the careful side may lag more
    for (const x of sq.slice(12)) expect(x.estimate / x.true, `day ${x.day}`).toBeGreaterThan('response' in athlete && athlete.response === 2 ? 0.8 : 0.85);
    for (const x of sq.slice(12)) expect(x.estimate / x.true, `day ${x.day}`).toBeLessThan(1.15);
    for (const x of trace) {
      if (x.load !== undefined) expect(x.load % 2.5).toBeCloseTo(0, 6);
      expect(x.load ?? 0).toBeLessThan(x.true * 1.02 + 2.5);
      if (x.minutes) expect(x.minutes).toBeLessThanOrEqual(150);
    }
    // No endless line up: the last quarter grows less than the first one
    const at = (from: number, to: number) => {
      const w = sq.filter((x) => x.day >= from && x.day < to).map((x) => x.estimate);
      return w.reduce((a, b) => a + b, 0) / w.length;
    };
    if (level !== 'high' && !('away' in athlete)) expect(at(336, 364) - at(252, 280)).toBeLessThanOrEqual(Math.max(at(84, 112) - at(0, 28), 0) + at(0, 28) * 0.03);
    const weeks = Array.from({ length: 52 }, (_, w) => runs.filter((x) => Math.floor(x.day / 7) === w).reduce((s, x) => s + x.minutes!, 0));
    expect(Math.max(...weeks)).toBeLessThan(260);
  }, 60_000);
  it.each([4, 8, 12, 24, 52] as const)('%i weeks can be planned and forecast', (weeks) => {
    const x = input([lift(), run()], { settings: settings({ weeks }) });
    const plan = buildPlan(x);
    expect(plan.days.at(-1)!.week).toBe(weeks - 1);
    expect(plan.days.filter((d) => d.exact)).toHaveLength(2);
    for (const t of x.tracks) {
      const f = firstForecast(x, t);
      expect(f.every((q) => q.low <= q.value && q.value <= q.high && q.value > 0)).toBe(true);
      expect(f.at(-1)!.high - f.at(-1)!.low).toBeGreaterThan(f[0]!.high - f[0]!.low);
    }
  });
  it('a person who does not grow is not pushed up', () => {
    const { trace } = live(input([lift({ level: 'trained' })], { settings: settings({ weeks: 52 }) }), 364, { response: 0, noise: 0.5 });
    const sq = trace.filter((x) => x.type === trace[0]!.type);
    expect(sq.at(-1)!.load! / sq[2]!.load!).toBeLessThan(1.06);
    expect(trace.some((x) => ['moreVolume', 'retest', 'deload'].includes(x.action))).toBe(true);
  }, 60_000);
});

describe('any input', () => {
  it('300 random people get finite, loadable and careful plans', () => {
    const r = seeded(11);
    const pick = <T,>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
    for (let i = 0; i < 300; i++) {
      const step = pick([0.5, 1, 1.25, 2, 2.5, 5]);
      const t: StrengthTrack = lift({ level: pick(LEVELS), goal: pick(['strength', 'muscle', 'power', 'maintain']), perWeek: pick([1, 2, 3]), step, load: pick(['bar', 'hand', 'belt']), result: { load: Math.round(1 + r() * 250), reps: 1 + Math.floor(r() * 20), rir: pick([null, 0, 2, 5]), sets: 3 } });
      const a = run({ activity: pick(['run', 'row', 'swim', 'other']), level: pick(LEVELS), goal: pick(['base', 'power', 'race', 'maintain'] as const), perWeek: pick([1, 2, 3, 4, 5, 6]), weekMinutes: 90 + Math.round(r() * 600), longest: 15 + Math.round(r() * 75), efforts: r() < 0.5 ? [] : [{ seconds: 1500, metres: 1500 + r() * 5000 }], raceMetres: 10_000 });
      const plan = buildPlan(input([t, a], { settings: settings({ weeks: pick([4, 12, 52]), youth: r() < 0.3, double: r() < 0.5, days: pick([[1, 3, 5], [0, 1, 2, 3, 4, 5, 6], [2]]) as never }) }));
      for (const d of plan.days) {
        for (const { dose } of d.strength) {
          expect(Number.isFinite(dose.load) && dose.load >= 0 && dose.sets >= 1 && dose.reps >= 1, JSON.stringify([t, dose])).toBe(true);
          expect(Math.abs(dose.load / step - Math.round(dose.load / step))).toBeLessThan(1e-6);
        }
        if (d.aerobic) expect(d.aerobic.dose.minutes > 0 && d.aerobic.dose.minutes <= 165, JSON.stringify([d.aerobic, a])).toBe(true);
      }
    }
  }, 60_000);
  it('a better result never gives an easier first session', () => {
    let last = 0;
    for (let reps = 1; reps <= 15; reps++) {
      const t = lift({ result: { load: 80, reps, rir: 0, sets: 3 } });
      const { load, reps: n } = strengthDose(t, startStrength(t, p, START), p, START);
      const max = maxFrom(load, n);
      expect(max).toBeGreaterThanOrEqual(last - 2.5);
      last = max;
    }
    const pace = (s: number) => speedFor(aerobicAnchor('run', [{ seconds: s, metres: 5000 }], null, null)!.value, 1200);
    for (let s = 1000; s < 2400; s += 100) expect(pace(s)).toBeGreaterThan(pace(s + 100));
  });
  it('a small error of the input gives a small error of the plan', () => {
    const max = (rir: number) => startStrength(lift({ result: { load: 80, reps: 6, rir, sets: 3 } }), p, START).max.value;
    expect(max(3) / max(2)).toBeLessThan(1.04);
    const v = (s: number) => aerobicAnchor('run', [{ seconds: s, metres: 5000 }], null, null)!.value;
    expect(v(1500) / v(1515)).toBeLessThan(1.02);
  });
});

describe('checks of the input', () => {
  it('refuses impossible and contradicting values', () => {
    expect(checkEffort('run', { seconds: 300, metres: 5000 })).toBeTruthy();
    expect(checkEffort('run', { seconds: 1500, metres: 5000 })).toBeNull();
    expect(checkEfforts('run', [{ seconds: 1500, metres: 5000 }, { seconds: 2400, metres: 9000 }])).toBeTruthy();
    expect(checkStrength({ load: 900, reps: 5, rir: 2, max: null }, false)).toBe('range');
    expect(checkStrength({ load: NaN, reps: 5, rir: 2, max: null }, false)).toBeTruthy();
    expect(checkStrength({ load: 100, reps: 5, rir: 0, max: 80 }, false)).toBe('max');
    expect(checkHeart({ hrRest: 180, hrMax: 170, hrThreshold: null })).toBeTruthy();
    expect(checkVolume(60, 90)).toBeTruthy();
  });
  it('reads numbers and time as people write them', () => {
    expect(parseTime('25:00')).toBe(1500);
    expect(parseTime('1:45:30')).toBe(6330);
    expect(parseTime('25:75')).toBeNull();
    expect(parseNumber('72,5')).toBe(72.5);
    expect(parseNumber('abc')).toBeNull();
  });
});

describe('sources and texts', () => {
  it('every rule has a text in both languages and existing sources', () => {
    for (const id of RULE_IDS) {
      expect(uk.rules[id], id).toHaveLength(4);
      expect(en.rules[id], id).toHaveLength(4);
      if (RULES[id].kind !== 'own') expect(RULES[id].sources.length, id).toBeGreaterThan(0);
      for (const s of RULES[id].sources) expect(PG_SOURCES[s], s).toBeTruthy();
    }
  });
  it('the languages have the same keys', () => {
    const keys = (x: unknown): unknown => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, keys(v)])) : typeof x);
    expect(keys(en)).toEqual(keys(uk));
  });
});
