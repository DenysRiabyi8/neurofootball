import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import type { SelectMode } from '@/engine/views';
import { sample } from '@/utils/rng';
import { adaptTrackingSpeed, selectObjects } from '../shared/select';
import { createWorld, resizeWorld, stepWorld } from './sim';

export const play: Play = async (run) => {
  const c = levelConfig('multiple-object-tracking', run.settings.level);
  for (let i = 0; i < run.settings.amount; i++) {
    run.attempt = i;
    const speed = c.speed * run.trackingSpeed * run.settings.speed;
    const world = createWorld(run.rng, c.objects, speed, run.stage.w / run.stage.h);
    const targets = sample(run.rng, world.bodies.map((b) => b.id), c.targets);
    const show = (mode: SelectMode, selected: number[] = []) =>
      run.show(
        { kind: 'field', world, mode, targets: mode === 'memorise' || mode === 'reveal' ? targets : [], selected, need: c.targets },
        mode === 'select' ? 'response' : mode === 'reveal' ? 'feedback' : 'stimulus',
      );

    const offResize = run.clock.onFrame(() => void resizeWorld(world, run.stage.w / run.stage.h));
    show('memorise');
    await run.wait(2600);
    show('track');
    await run.wait(700);
    const offMove = run.clock.onFrame((dt) => stepWorld(run.rng, world, dt, speed));
    await run.wait(run.demo ? 4000 : c.moveMs);
    offMove();
    run.cue('scan');
    const picked = await selectObjects(run, c.targets, (s) => show('select', s));
    const hits = picked.filter((p) => targets.includes(p)).length;
    const ok = hits === c.targets;
    run.record({ kind: ok ? 'correct' : 'wrong', score: hits, max: c.targets });
    run.trackingSpeed = adaptTrackingSpeed(run.trackingSpeed, hits, c.targets);
    run.cue(ok ? 'ok' : 'bad');
    show('reveal', picked);
    await run.wait(ok ? 1300 : 2300);
    offResize();
  }
};
