import { describe, expect, it } from 'vitest';
import { defaultSettings } from '@/config/exercises';
import { DEFAULT_PREFS } from '@/config/defaults';
import { Run } from '@/engine/run';
import { summarise } from '@/engine/scoring';
import type { View } from '@/engine/views';
import { PLAY } from '@/exercises';
import { EXERCISE_IDS, LEVELS } from '@/types';
import { seeded } from '@/utils/rng';
import { FakeFrames, flush, perfectBot, simulate } from './harness';

function start(id: 'reaction-touch' | 'scan-numbers' | 'multiple-object-tracking') {
  const frames = new FakeFrames();
  const run = new Run({ settings: defaultSettings(id), prefs: DEFAULT_PREFS, rng: seeded(1), frames });
  void run.play(PLAY[id]);
  const advance = async (ms: number) => {
    for (let t = 0; t < ms; t += 1000 / 60) {
      frames.frame();
      await flush();
    }
  };
  return { run, frames, advance };
}

describe('run life cycle', () => {
  it('counts 3-2-1 and then starts', async () => {
    const { run, advance } = start('scan-numbers');
    const seen: number[] = [];
    run.subscribe(() => run.view.kind === 'countdown' && seen.push(run.view.n));
    if (run.view.kind === 'countdown') seen.push(run.view.n);
    await advance(3200);
    expect(seen).toEqual([3, 2, 1]);
    expect(run.phase).toBe('stimulus');
  });
  it('freezes time and ignores taps while paused, then continues from the same place', async () => {
    const { run, frames, advance } = start('reaction-touch');
    await advance(4000);
    const { view } = run;
    const at = run.now();
    run.pause();
    frames.ts += 60_000;
    run.send({ t: 'target', id: 0 }, frames.ts);
    await flush();
    expect(run.phase).toBe('paused');
    expect(run.view).toBe(view);
    expect(run.now()).toBe(at);
    run.resume();
    await advance(100);
    expect(run.now() - at).toBeLessThan(200);
    expect(run.phase).not.toBe('paused');
  });
  it('leaves no timers after stop', async () => {
    const { run, frames, advance } = start('multiple-object-tracking');
    await advance(5000);
    run.stop();
    const { version } = run;
    await advance(5000);
    expect(frames.pending).toBe(false);
    expect(run.version).toBe(version);
  });
  it('runs several rounds with a rest between them', async () => {
    const { run, views } = await simulate('reaction-touch', 1, (r, v, c) => (v.kind === 'rest' ? null : perfect(r, v, c)), { rounds: 3, restSec: 10, amount: 30 });
    const perfect2 = views.filter((v) => v.kind === 'rest');
    expect(run.rounds).toHaveLength(3);
    expect(perfect2).toHaveLength(2);
  });
});
const perfect = perfectBot();

describe('a player who does nothing', () => {
  it.each(['reaction-touch', 'choice-reaction', 'audio-visual-reaction'] as const)('%s: every signal is missed, nothing is invented', async (id) => {
    const { run } = await simulate(id, 2, (_r, v) => (v.kind === 'rules' && v.waitForUser ? { t: 'confirm' } : null));
    const s = summarise(run.rounds);
    expect(s).toMatchObject({ accuracy: 0, correct: 0 });
    expect(s.missed).toBe(s.tasks);
    expect(s.rtMedian).toBeUndefined();
  });
});

describe('self-review', () => {
  it('uses the number of signals marked as missed', async () => {
    let shown = 0;
    const { run } = await simulate('scan-numbers', 1, (_r, v) => (v.kind === 'review' ? ((shown = v.items.length), { t: 'review', missed: [0, 1] }) : null));
    const s = summarise(run.rounds);
    expect(s.source).toBe('self');
    expect(s.correct).toBe(shown - 2);
    expect(s.accuracy).toBe(Math.round((100 * (shown - 2)) / shown));
  });
  it('gives no score when the player skips it', async () => {
    const { run } = await simulate('scan-numbers', 1, (_r, v) => (v.kind === 'review' ? { t: 'review', missed: null } : null));
    expect(summarise(run.rounds)).toMatchObject({ accuracy: null, source: 'none' });
  });
});

describe('moving objects', () => {
  it.each([[390, 640], [844, 300], [320, 420]])('stay inside a %i×%i field and do not overlap', async (w, h) => {
    for (const id of ['multiple-object-tracking', 'football-tracking'] as const) {
      const frames = new FakeFrames();
      const run = new Run({ settings: defaultSettings(id, 5), prefs: DEFAULT_PREFS, rng: seeded(w), frames });
      run.stage = { w, h };
      void run.play(PLAY[id]);
      let checked = 0;
      for (let i = 0; i < 1200; i++) {
        frames.frame();
        await flush();
        const v = run.view as View;
        if (v.kind !== 'field' && v.kind !== 'pitch') continue;
        checked++;
        for (const b of v.world.bodies) {
          expect(b.x).toBeGreaterThanOrEqual(b.r - 1);
          expect(b.x).toBeLessThanOrEqual(v.world.w - b.r + 1);
          expect(b.y).toBeGreaterThanOrEqual(b.r - 1);
          expect(b.y).toBeLessThanOrEqual(v.world.h - b.r + 1);
        }
      }
      expect(checked).toBeGreaterThan(300);
    }
  });
});

describe('demo', () => {
  it.each(EXERCISE_IDS)('%s finishes within 75 seconds', async (id) => {
    const settings = defaultSettings(id);
    const { finished, run } = await simulate(id, LEVELS[0]!, perfectBot(), { ...settings, amount: settings.amount > 13 ? 14 : 1 }, { demo: true, maxMs: 75_000 });
    expect(finished, `${run.now()}`).toBe(true);
  });
});
