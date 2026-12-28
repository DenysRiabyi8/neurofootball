import type { Run } from '@/engine/run';
import type { Cue, RuleTitle, Visual } from '@/engine/views';

export interface ChoiceTrial { signal: Visual; answers: string[]; cue?: Cue; priority?: RuleTitle }

/** One signal, one or two correct buttons, time measured from the signal to the last correct tap. */
export async function choiceTrial(run: Run, trial: ChoiceTrial, options: string[], o: { delay: readonly [number, number]; windowMs: number }) {
  const need = trial.answers.length;
  const show = (signal: Visual | null, chosen: string[], phase: 'stimulus' | 'feedback', flash?: 'ok' | 'bad') =>
    run.show({ kind: 'choice', signal, options, need, chosen, flash, priority: trial.priority }, phase);

  show(null, [], 'stimulus');
  await run.wait(run.tempo(run.random(o.delay)));
  run.countSignal();
  if (trial.cue) run.cue(trial.cue);
  show(trial.signal, [], 'stimulus');
  const onset = run.now();
  const pauses = run.pauses;
  const deadline = onset + run.tempo(o.windowMs);
  const chosen: string[] = [];
  let at = onset;
  while (chosen.length < need) {
    const a = await run.input({ timeoutMs: deadline - run.now(), accept: (i) => i.t === 'option' && !chosen.includes(i.id), instant: true });
    if (!a || a.input.t !== 'option') break;
    chosen.push(a.input.id);
    at = a.at;
    if (!trial.answers.includes(a.input.id)) break;
    if (chosen.length < need) show(trial.signal, [...chosen], 'stimulus');
  }
  const wrong = chosen.some((x) => !trial.answers.includes(x));
  const ok = !wrong && chosen.length === need;
  const score = wrong ? 0 : chosen.length;
  run.record({
    kind: ok ? 'correct' : wrong ? 'wrong' : 'missed',
    rt: ok && run.pauses === pauses ? at - onset : undefined,
    score, max: need,
  });
  if (!ok) run.cue('bad');
  show(trial.signal, chosen, 'feedback', ok ? 'ok' : 'bad');
  await run.wait(ok ? 250 : 600);
}
