import { levelConfig } from '@/config/levels';
import type { Play, Run } from '@/engine/run';
import type { SelectMode, View } from '@/engine/views';
import { sample, shuffle } from '@/utils/rng';
import { resizeWorld } from '../multiple-object-tracking/sim';
import { adaptTrackingSpeed, selectObjects } from '../shared/select';
import { PitchSim } from './sim';

type Question = Extract<View, { kind: 'pitch' }>['question'];

export const play: Play = async (run) => {
  const c = levelConfig('football-tracking', run.settings.level);
  for (let i = 0; i < run.settings.amount; i++) {
    run.attempt = i;
    const speed = c.speed * run.trackingSpeed * run.settings.speed;
    const sim = new PitchSim(run.rng, { ...c, speed }, run.stage.w / run.stage.h);
    const { world } = sim;
    // In the free partner scenario the player follows his own team
    const targets = c.freePartner ? [0, 1, 2, 3] : sample(run.rng, world.bodies.map((b) => b.id), c.targets);
    const show = (mode: SelectMode, question: Question, extra: { selected?: number[]; need?: number; targets?: number[] } = {}) =>
      run.show(
        { kind: 'pitch', world, mode, question, selected: extra.selected ?? [], need: extra.need ?? c.targets, targets: extra.targets ?? [] },
        mode === 'select' ? 'response' : mode === 'reveal' ? 'feedback' : 'stimulus',
      );
    const off = run.clock.onFrame(() => void resizeWorld(world, run.stage.w / run.stage.h));

    show('memorise', 'memorise', { targets });
    await run.wait(3000);
    show('track', 'track');
    await run.wait(600);
    const offMove = run.clock.onFrame((dt) => sim.step(dt));
    const move = run.demo ? 4000 : c.moveMs;
    await run.wait(c.freePartner ? move - 2500 : move);
    if (c.freePartner) {
      sim.openSpace = true;
      await run.wait(2500);
      await until(run, () => sim.hasClearFreePartner, 4000);
    } else {
      sim.passesStopped = true;
      await until(run, () => sim.settled, 3000);
    }
    offMove();
    if (world.ball) world.ball.visible = c.freePartner;
    run.cue('scan');

    const picked = await selectObjects(run, c.targets, (selected) => show('select', 'players', { selected }));
    const hits = picked.filter((p) => targets.includes(p)).length;
    run.record({ kind: hits === c.targets ? 'correct' : 'wrong', score: hits, max: c.targets });
    run.trackingSpeed = adaptTrackingSpeed(run.trackingSpeed, hits, c.targets);
    run.cue(hits === c.targets ? 'ok' : 'bad');
    show('reveal', 'players', { selected: picked, targets });
    await run.wait(hits === c.targets ? 1200 : 2200);

    if (c.freePartner) {
      const letters = shuffle(run.rng, ['A', 'B', 'C', 'D']);
      world.bodies.filter((b) => b.team === 1).forEach((b, k) => (b.label = letters[k]));
      await ask(run, sim.freedom()[0]!.id, 'free', show);
    } else if (c.ball) {
      await ask(run, sim.carrier, 'ball', show);
    }
    off();
  }
};

type Show = (mode: SelectMode, question: Question, extra?: { selected?: number[]; need?: number; targets?: number[] }) => void;

async function ask(run: Run, answer: number, question: 'ball' | 'free', show: Show) {
  const [picked] = await selectObjects(run, 1, (selected) => show('select', question, { selected, need: 1 }));
  const ok = picked === answer;
  run.record({ kind: ok ? 'correct' : 'wrong' });
  run.cue(ok ? 'ok' : 'bad');
  show('reveal', question, { selected: picked === undefined ? [] : [picked], targets: [answer], need: 1 });
  await run.wait(ok ? 1200 : 2200);
}

/** Lets the scenario run on until the question has a clear answer. */
async function until(run: Run, done: () => boolean, maxMs: number) {
  const end = run.now() + maxMs;
  while (!done() && run.now() < end) await run.wait(16);
}
