import { type BallMathCfg, levelConfig } from '@/config/levels';
import type { Play } from '@/engine/run';
import { int, pick, type Rng } from '@/utils/rng';

export interface Problem { text: string; answer: number }

const add10 = (r: Rng): Problem => {
  const a = int(r, 1, 9);
  const b = int(r, 1, 10 - a);
  return { text: `${a} + ${b}`, answer: a + b };
};
const addSub20 = (r: Rng): Problem => {
  if (r() < 0.5) {
    const a = int(r, 3, 17);
    const b = int(r, 2, 20 - a);
    return { text: `${a} + ${b}`, answer: a + b };
  }
  const a = int(r, 6, 20);
  const b = int(r, 2, a - 1);
  return { text: `${a} − ${b}`, answer: a - b };
};
const mulSub = (r: Rng): Problem => {
  if (r() < 0.6) {
    const a = int(r, 2, 9);
    const b = int(r, 2, 9);
    return { text: `${a} × ${b}`, answer: a * b };
  }
  const a = int(r, 21, 60);
  const b = int(r, 6, 19);
  return { text: `${a} − ${b}`, answer: a - b };
};
const twoOps = (r: Rng): Problem => {
  if (r() < 0.5) {
    const a = int(r, 2, 9);
    const b = int(r, 2, 6);
    const c = int(r, 1, 9);
    return r() < 0.5 || a * b <= c
      ? { text: `${a} × ${b} + ${c}`, answer: a * b + c }
      : { text: `${a} × ${b} − ${c}`, answer: a * b - c };
  }
  const a = int(r, 8, 25);
  const b = int(r, 3, 15);
  const c = int(r, 2, a - 2);
  return { text: `${a} + ${b} − ${c}`, answer: a + b - c };
};
const division = (r: Rng): Problem => {
  const b = int(r, 2, 6);
  const q = int(r, 2, 9);
  const c = int(r, 1, 9);
  return { text: `${b * q} ÷ ${b} + ${c}`, answer: q + c };
};

export function createProblem(r: Rng, ops: BallMathCfg['ops']): Problem {
  switch (ops) {
    case 'add10': return add10(r);
    case 'addSub20': return addSub20(r);
    case 'mulSub': return mulSub(r);
    case 'twoOps': return twoOps(r);
    case 'mixed': return pick(r, [mulSub, twoOps, division])(r);
  }
}

export const play: Play = async (run) => {
  const c = levelConfig('ball-math', run.settings.level);
  let previous = '';
  for (let i = 0; i < run.settings.amount; i++) {
    run.attempt = i;
    let p: Problem;
    do p = createProblem(run.rng, c.ops);
    while (p.text === previous);
    previous = p.text;

    run.show({ kind: 'blank', note: 'ball' }, 'stimulus');
    await run.wait(run.random([1200, 3200]));
    run.cue('scan');
    run.countSignal();
    run.show({ kind: 'signal', visual: { t: 'text', v: p.text } }, 'stimulus');
    run.say({ t: 'math', text: p.text });
    await run.wait(run.tempo(c.showMs));
    run.show({ kind: 'blank', note: 'ball' }, 'stimulus');
    await run.wait(run.tempo(c.workMs));

    // Time to stop the ball and come up to the phone
    run.cue('approach');
    run.show({ kind: 'blank', note: 'approach' }, 'stimulus');
    await run.wait(1500);
    const limitMs = c.limitMs ? run.tempo(c.limitMs) : undefined;
    run.show({ kind: 'keypad', limitMs, startedAt: run.now() }, 'response');
    const a = await run.input({ timeoutMs: limitMs, accept: (x) => x.t === 'number' });
    const value = a?.input.t === 'number' ? a.input.value : null;
    const ok = value === p.answer;
    run.record({ kind: value === null ? 'missed' : ok ? 'correct' : 'wrong' });
    run.cue(ok ? 'ok' : 'bad');
    run.show({ kind: 'feedback', ok, correct: { t: 'text', v: `${p.text} = ${p.answer}` } }, 'feedback');
    await run.wait(ok ? 1000 : 2200);
  }
};
