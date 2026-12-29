import { describe, expect, it } from 'vitest';
import { shiftDay } from '@/aerobic/core/days';
import { isHard } from '@/progression/core/aerobic';
import { buildPlan } from '@/progression/core/engine';
import { dayInfo, lastDecision, storyOf, weekSums, whyDay } from '@/progression/core/explain';
import type { AerobicTrack, StrengthTrack } from '@/progression/core/types';
import { input, lift, live, run, settings, START } from './athlete';

const starts = [
  input([lift()]), input([run()]), input([lift(), run()]), input([lift({ perWeek: 3 }), run({ perWeek: 4, level: 'trained' })]),
];

describe('why a session stands on its day', () => {
  it('never contradicts the neighbouring days', () => {
    const seen = new Set<string>();
    for (const x of [...starts, ...starts.map((s) => live(s, 24, { noise: 1, skip: 0.1 }).x)]) {
      const plan = buildPlan(x);
      const around = (day: string, by: number) => {
        const d = dayInfo(x, plan, shiftDay(day, by));
        const hard = [...d.logs, ...d.planned].some((s) => s.kind === 'strength') || d.logs.some((l) => l.aerobic && isHard(l.aerobic.planned.type)) || d.planned.some((s) => s.aerobic && isHard(s.aerobic.dose.type));
        return hard ? 'hard' : d.logs.length + d.planned.length ? 'easy' : 'rest';
      };
      for (const s of plan.days) {
        const { notes, reason } = whyDay(x, plan, s);
        expect(!!reason !== notes.length > 0, s.key).toBe(true);
        if (reason) seen.add(reason);
        if (reason === 'afterRest') expect(around(s.day, -1)).toBe('rest');
        if (reason === 'afterEasy') expect(around(s.day, -1)).toBe('easy');
        if (reason === 'easyAfter') expect(around(s.day, -1)).toBe('hard');
        if (reason === 'easyBefore') expect(around(s.day, 1)).toBe('hard');
        if (reason === 'free') expect(shiftDay(s.day, -1) < START).toBe(true);
      }
    }
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
});

describe('the last decision', () => {
  it('belongs to the same kind of session', () => {
    const { x } = live(starts[3]!, 30, { noise: 1 });
    const plan = buildPlan(x);
    let found = 0;
    for (const s of plan.days.filter((d) => d.exact)) {
      for (const id of s.aerobic ? [s.aerobic.trackId] : s.strength.map((e) => e.trackId)) {
        const d = lastDecision(x, s, id);
        const kind = s.aerobic?.dose.type ?? s.strength.find((e) => e.trackId === id)!.dose.variant;
        const same = x.logs.filter((l) => (l.aerobic?.trackId === id && l.aerobic.planned.type === kind) || l.strength.some((e) => e.trackId === id && e.planned.variant === kind)).at(-1);
        expect(d).toBe(same ? (same.aerobic?.decision ?? same.strength.find((e) => e.trackId === id)!.decision) : null);
        if (d) found++;
      }
    }
    expect(found).toBeGreaterThan(0);
  });
});

describe('weeks of the whole plan', () => {
  it('cover the cycle and add up to the sessions', () => {
    for (const x of [starts[2]!, live(starts[2]!, 20).x]) {
      const plan = buildPlan(x);
      const weeks = weekSums(x, plan);
      expect(weeks).toHaveLength(12);
      expect(weeks[0]!.start).toBe(START);
      const minutes = plan.days.reduce((n, d) => n + (d.aerobic?.dose.minutes ?? 0), 0) + x.logs.reduce((n, l) => n + (l.aerobic?.minutes ?? 0), 0);
      expect(Math.abs(weeks.reduce((n, w) => n + w.minutes, 0) - minutes)).toBeLessThan(12);
      expect(weeks.reduce((n, w) => n + w.lifts, 0)).toBe([...plan.days, ...x.logs].filter((d) => d.kind === 'strength').length);
    }
  });
  it('one kind of goal leaves the other at zero', () => {
    const only = (t: StrengthTrack | AerobicTrack) => { const x = input([t]); return weekSums(x, buildPlan(x)); };
    expect(only(lift()).every((w) => w.minutes === 0 && w.kilos > 0)).toBe(true);
    expect(only(run()).every((w) => w.kilos === 0 && w.lifts === 0 && w.minutes > 0)).toBe(true);
  });
});

describe('the story of the plan', () => {
  it('names loads that are really in the plan', () => {
    for (const weeks of [4, 8, 12, 24, 52] as const) {
      for (const t of [lift(), lift({ goal: 'muscle' }), lift({ goal: 'power' }), lift({ goal: 'maintain' })]) {
        const x = input([t], { settings: settings({ weeks }) });
        const plan = buildPlan(x);
        const s = storyOf(x, plan, t);
        if (s?.kind !== 'strength') throw new Error('no story');
        const doses = plan.days.flatMap((d) => d.strength.map((e) => e.dose));
        expect(doses).toContain(s.from);
        expect(doses).toContain(s.to);
        expect(s.from.variant).toBe(s.to.variant);
        if (t.goal !== 'maintain') expect(s.to.load, `${t.goal} ${weeks}`).toBeGreaterThanOrEqual(s.from.load);
      }
      const x = input([run()], { settings: settings({ weeks }) });
      const plan = buildPlan(x);
      const s = storyOf(x, plan, x.tracks[0]!);
      if (s?.kind !== 'aerobic') throw new Error('no story');
      expect(s.to).toBeGreaterThanOrEqual(s.from);
      expect(s.easy / s.all).toBeGreaterThan(0);
      expect(s.easy).toBeLessThanOrEqual(s.all);
    }
  });
});
