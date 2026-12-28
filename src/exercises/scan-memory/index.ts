import { levelConfig, SCAN_CUE_LEAD_MS } from '@/config/levels';
import type { Play } from '@/engine/run';
import { COLOR_TOKENS, DIGIT_TOKENS, digitSet, mixedSet, recallSequence, SHAPE_TOKENS } from '../shared/tokens';

export const play: Play = async (run) => {
  const c = levelConfig('scan-memory', run.settings.level);
  for (let i = 0; i < run.settings.amount; i++) {
    run.attempt = i;
    const tokens = c.mixed ? mixedSet(run.rng, c.length) : digitSet(run.rng, c.length);
    run.show({ kind: 'blank', note: 'ball' }, 'stimulus');
    let at = run.now() + run.random([1800, 3000]);
    for (const token of tokens) {
      await run.waitUntil(at - SCAN_CUE_LEAD_MS);
      run.cue('scan');
      await run.waitUntil(at);
      run.show({ kind: 'signal', visual: token }, 'stimulus');
      await run.waitUntil(at + run.tempo(c.showMs));
      run.show({ kind: 'blank', note: 'ball' }, 'stimulus');
      at += run.tempo(run.random(c.every));
    }
    await run.wait(1500);
    run.countSignal(tokens.length);
    const pad = c.mixed ? [...DIGIT_TOKENS, ...COLOR_TOKENS, ...SHAPE_TOKENS] : DIGIT_TOKENS;
    await recallSequence(run, tokens, pad, c.reverse);
  }
};
