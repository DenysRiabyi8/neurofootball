import { describe, expect, it } from 'vitest';
import { ASSESSMENT, assessmentSource } from '@/reactive/core/assessment';
import { defaultCalibration } from '@/reactive/core/defaults';
import { ScenarioGenerator } from '@/reactive/core/generator';
import { defaultReactiveSettings, resolveProfile } from '@/reactive/core/levels';
import { SESSION_PHASES, SessionMachine, type SessionPhase } from '@/reactive/core/machine';
import { ReactiveSession, type SessionBlock, type SessionKind, type SessionView } from '@/reactive/core/session';
import { ASSESSMENT_BLOCKS, type Level, LEVELS, REACTIVE_IDS, type ReactiveExerciseId, type ReactiveMode } from '@/reactive/core/types';
import { FakeFrames, flush } from './harness';

type Scene = Extract<SessionView, { kind: 'scene' }>;
type Player = (v: Scene, sinceMs: number) => string | null;
const block = (exercise: ReactiveExerciseId, level: Level, mode: ReactiveMode, patch: Partial<SessionBlock> = {}): SessionBlock => ({
  exercise, level, rounds: 1, amount: { sec: 60 }, restSec: 10,
  source: (seed) => new ScenarioGenerator({ exercise, level, mode, seed, calibration: defaultCalibration(), profile: resolveProfile(exercise, { level, step: 1 }, defaultReactiveSettings(mode)) }), ...patch,
});

async function run(blocks: SessionBlock[], mode: ReactiveMode, player: Player | null, o: { kind?: SessionKind; seed?: number; during?: (s: ReactiveSession, ms: number) => void; maxMs?: number } = {}) {
  const frames = new FakeFrames();
  const s = new ReactiveSession({ blocks, mode, kind: o.kind ?? 'training', seed: o.seed ?? 7, checkView: true, frames });
  const phases: SessionPhase[] = [];
  let seen: unknown = null;
  let from = 0;
  s.subscribe(() => { if (phases.at(-1) !== s.phase) phases.push(s.phase); });
  void s.play();
  const start = frames.ts;
  while (s.phase !== 'completed' && frames.ts - start < (o.maxMs ?? 3_600_000)) {
    frames.frame();
    await flush();
    const v = s.view;
    if (v.kind === 'intro' || v.kind === 'visible' || v.kind === 'familiar') s.next();
    else if (v.kind === 'self') s.next({ decisions: 3, losses: 1, technique: 4 });
    else if (v.kind === 'scene' && !v.verdict && player) {
      if (v.scene !== seen) { seen = v.scene; from = frames.ts; }
      const a = player(v, frames.ts - from);
      if (a) s.answer(a, frames.ts);
    }
    o.during?.(s, frames.ts - start);
  }
  return { s, phases, frames, ms: frames.ts - start };
}
const perfect = (rt: number): Player => (v, t) => (t >= rt && !v.given && v.valid.length ? v.valid[0]! : null);

describe('session', () => {
  it.each(REACTIVE_IDS.flatMap((id) => LEVELS.map((l) => [id, l] as const)))('%s level %i: a careful player makes no mistakes', async (id, level) => {
    const { s } = await run([block(id, level, 'screen', { amount: { sec: 30 } })], 'screen', perfect(450));
    const m = s.rounds[0]![0]!.metrics!;
    expect(m.trials).toBeGreaterThan(6);
    expect(m.accuracy).toBe(100);
    expect(m.commissions + m.changeErrors + m.missed).toBe(0);
    if (m.rtMedian !== null) expect(Math.abs(m.rtMedian - 450)).toBeLessThan(40);
  });
  it('counts silence as missed signals and right no-go', async () => {
    const m = (await run([block('fake-signal', 2, 'screen')], 'screen', null)).s.rounds[0]![0]!.metrics!;
    expect(m.nogo).toBeGreaterThan(0);
    expect(m.commissions).toBe(0);
    expect(m.correct).toBe(m.nogo);
    expect(m.missed).toBe(m.trials - m.nogo);
    expect(m.rtMedian).toBeNull();
  });
  it('counts answers to fakes as commissions, apart from cancels', async () => {
    const eager: Player = (v, t) => (t > 300 && !v.given ? v.options[0]! : null);
    const m = (await run([block('fake-signal', 2, 'screen')], 'screen', eager)).s.rounds[0]![0]!.metrics!;
    expect(m.commissions).toBe(m.nogo);
    expect(m.stops).toBe(0);
  });
  it('finds the old decision after a change', async () => {
    let old: string | undefined;
    const stubborn: Player = (v, t) => {
      if (!v.changed) old = v.valid[0];
      return v.changed && t > 300 && !v.given ? old! : !v.changed && t > 1300 && !v.given ? v.valid[0]! : null;
    };
    const m = (await run([block('decision-override', 2, 'screen')], 'screen', stubborn)).s.rounds[0]![0]!.metrics!;
    expect(m.changes).toBeGreaterThan(0);
    expect(m.changeErrors).toBe(m.changes);
  });
  it('ball mode never needs a touch and never measures reaction', async () => {
    const { s, phases, ms } = await run([block('chaos-football', 4, 'ball', { rounds: 2, amount: { sec: 45 } })], 'ball', null);
    expect(s.rounds[0]).toHaveLength(2);
    for (const r of s.rounds[0]!) {
      expect(r.metrics).toBeNull();
      expect(r.self).toBeDefined();
      expect(r.counts.tasks).toBeGreaterThan(5);
      expect(r.ms).toBeGreaterThan(44_000);
      expect(r.ms).toBeLessThan(58_000);
    }
    expect(phases).toEqual(expect.arrayContaining(['instructions', 'calibration', 'setup', 'countdown', 'initial', 'active', 'change', 'self', 'rest', 'completed']));
    expect(ms).toBeLessThan(150_000);
  });
  it('pause stops the clock and resume goes on from the same place', async () => {
    const frames = new FakeFrames();
    const s = new ReactiveSession({ blocks: [block('late-decision', 1, 'screen')], mode: 'screen', kind: 'practice', seed: 1, frames });
    void s.play();
    for (let i = 0; i < 400; i++) { frames.frame(); await flush(); }
    const at = s.now();
    const { phase } = s;
    s.pause();
    expect(s.phase).toBe('paused');
    expect(frames.pending).toBe(false);
    frames.ts += 60_000;
    s.resume();
    frames.frame();
    await flush();
    expect(s.now() - at).toBeLessThan(40);
    expect(s.phase === phase || s.phase !== 'paused').toBe(true);
    s.stop();
    expect(frames.pending).toBe(false);
  });
  it('skips a round and keeps what was done', async () => {
    let skipped = false;
    const { s, ms } = await run([block('dynamic-space', 2, 'screen', { rounds: 2 })], 'screen', perfect(400), { during: (x, t) => { if (!skipped && t > 20_000) { skipped = true; x.skipRound(); } } });
    expect(s.rounds[0]).toHaveLength(2);
    expect(s.rounds[0]![0]!.ms).toBeLessThan(20_000);
    expect(s.rounds[0]![0]!.metrics!.missed).toBe(0);
    expect(ms).toBeLessThan(110_000);
  });
  it('skipping during the countdown leaves no empty round', async () => {
    let skipped = false;
    const { s } = await run([block('dynamic-space', 2, 'screen', { rounds: 2, amount: { sec: 20 } })], 'screen', perfect(400), { during: (x) => { if (!skipped && x.phase === 'countdown') { skipped = true; x.skipRound(); } } });
    expect(s.rounds[0]).toHaveLength(1);
  });
  it('gives more time when the answers go wrong', async () => {
    const at: number[] = [];
    const source = (seed: number) => {
      const g = new ScenarioGenerator({ exercise: 'dynamic-space', level: 5, mode: 'screen', seed, calibration: defaultCalibration(), profile: resolveProfile('dynamic-space', { level: 5, step: 1 }, defaultReactiveSettings('screen')) });
      return { next: (scale?: number) => { at.push(scale!); return g.next(scale); } };
    };
    await run([block('dynamic-space', 5, 'screen', { adaptive: true, source })], 'screen', null);
    expect(at.at(-1)!).toBeGreaterThan(1.05);
    at.length = 0;
    await run([block('dynamic-space', 5, 'screen', { adaptive: true, source })], 'screen', perfect(350));
    expect(at.at(-1)!).toBeLessThan(0.95);
  });
  it('runs the whole screen test with the planned number of tasks', async () => {
    const blocks: SessionBlock[] = ASSESSMENT_BLOCKS.map((id) => ({ exercise: id, level: 1, rounds: 1, amount: { trials: ASSESSMENT[id].trials }, practice: ASSESSMENT[id].practice, restSec: 0, source: (seed) => assessmentSource(id, seed, ASSESSMENT[id].trials) }));
    // Slower on switched and disagreeing signals, so both costs are known in advance
    let last = '';
    const human: Player = (v, t) => {
      const f = v.scene.focus?.[0] ?? '';
      const slow = (f && last && f !== last) || (v.scene.flank && v.scene.flank !== v.scene.arrow?.dir);
      if (t < (slow ? 600 : 400) || v.given || !v.valid.length) return null;
      if (f) last = f;
      return v.valid[0]!;
    };
    const { s } = await run(blocks, 'screen', human, { kind: 'test' });
    s.rounds.forEach((r, i) => {
      const m = r[0]!.metrics!;
      expect(m.trials).toBe(ASSESSMENT[ASSESSMENT_BLOCKS[i]!].trials);
      expect(m.accuracy).toBe(100);
    });
    expect(Math.abs(s.rounds[3]![0]!.metrics!.switchCost! - 200)).toBeLessThan(40);
    expect(Math.abs(s.rounds[4]![0]!.metrics!.interferenceCost! - 200)).toBeLessThan(40);
    expect(s.rounds[2]![0]!.metrics!.nogo).toBe(8);
    expect(s.rounds[5]![0]!.metrics!.changes).toBe(10);
  });
});

describe('phases', () => {
  it('pauses only phases with a clock and returns to the same one', () => {
    for (const p of SESSION_PHASES) {
      const m = new SessionMachine();
      m.phase = p;
      const timed = ['countdown', 'initial', 'active', 'change', 'response', 'feedback', 'rest'].includes(p);
      expect(m.can('paused')).toBe(timed);
      if (timed) { m.to('paused'); m.resume(); expect(m.phase).toBe(p); }
    }
  });
  it('refuses a jump that makes no sense', () => {
    const m = new SessionMachine();
    expect(() => m.to('feedback')).toThrow();
  });
});
