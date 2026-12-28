import { levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import { COLOR_TOKENS, DIGIT_TOKENS, mixedSet, recallSequence, SHAPE_TOKENS } from '../shared/tokens';

const PAD = [...DIGIT_TOKENS, ...COLOR_TOKENS, ...SHAPE_TOKENS];

export const play: Play = async (run) => {
  const c = levelConfig('ball-memory', run.settings.level);
  for (let i = 0; i < run.settings.amount; i++) {
    run.attempt = i;
    const tokens = c.length < 3 ? mixedSet(run.rng, 3).slice(0, c.length) : mixedSet(run.rng, c.length);
    run.countSignal(tokens.length);
    run.show({ kind: 'blank', note: 'ready' }, 'stimulus');
    await run.wait(1000);
    run.cue('scan');
    run.show({ kind: 'memorise', tokens }, 'stimulus');
    await run.wait(run.tempo(c.showMs));
    // Speed never shortens the work with the ball: its length is the difficulty itself.
    const work = run.demo ? 5000 : c.workMs;
    run.cue('go');
    run.show({ kind: 'blank', note: 'ball', remainMs: work }, 'stimulus');
    await run.wait(work);
    await recallSequence(run, tokens, PAD, c.reverse);
  }
};
