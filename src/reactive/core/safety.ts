import { parts } from './actions';
import { MIN_BALL_PAUSE, MIN_CHANGE_GAP, safeTime } from './generator';
import type { Calibration, ReactiveAction, ReactiveMode, ReactiveScenario } from './types';

const HARD_RUN = 'accelerate';

/** Everything that would make a task impossible, unclear or unsafe. An empty list means it may be shown. */
export function scenarioProblems(s: ReactiveScenario, mode: ReactiveMode, c: Calibration, book: Map<string, ReactiveAction>): string[] {
  const out: string[] = [];
  const add = (bad: boolean, text: string) => bad && out.push(text);
  add(!s.states.length, 'no states');
  add(s.states[0]?.at !== 0, 'first state is late');
  add(s.foreperiodMs < 400, 'no time before the signal');
  add(new Set(s.options).size !== s.options.length, 'repeated options');
  add(s.options.length > 6 || !s.options.length, 'wrong number of options');
  s.states.forEach((x, i) => {
    const { scene } = x;
    const prev = s.states[i - 1];
    add(x.valid.some((v) => !s.options.includes(v)), 'right answer is not offered');
    add(!x.valid.length && !(scene.word === 'cancel' || s.kind === 'nogo'), 'nothing to do without a stop signal');
    add(!!x.valid.length && scene.word === 'cancel', 'cancel with an answer');
    if (scene.zones) {
      add(!scene.zones.some((z) => z.state === 'open'), 'all directions are closed');
      add(x.valid.some((v) => scene.zones!.find((z) => z.dir === parts(v).dir)?.state !== 'open'), 'way into a closed direction');
      add(scene.zones.some((z) => z.mark) && !scene.mark, 'marks without a rule');
    }
    if (scene.constraint?.kind === 'avoid') add(x.valid.includes(scene.constraint.dir), 'ruled out direction is right');
    add([scene.arrow, scene.digit, scene.shape].filter((e) => e !== undefined).length > 1 && !scene.focus?.length, 'several signals without a priority');
    add(!!scene.badge && !scene.criterion, 'marked signal without a criterion');
    add(!!scene.signal && !scene.rule, 'signal without a rule');
    if (prev) {
      add(x.at - prev.at < MIN_CHANGE_GAP, 'changes are too close');
      add(JSON.stringify(prev.scene) === JSON.stringify(scene), 'change without a difference');
    }
    if (mode === 'ball') {
      add(!!scene.action && !book.has(scene.action), 'unknown action');
      // The phone stands in front, so nobody sprints towards it or brakes from a sprint
      add(scene.action === HARD_RUN && (x.valid.includes('forward') || scene.arrow?.dir === 'forward'), 'sprint towards the phone');
      add(prev?.scene.action === HARD_RUN && scene.word === 'stop', 'hard braking');
    }
  });
  if (mode === 'ball') {
    add(s.foreperiodMs < MIN_BALL_PAUSE, 'no pause after the last action');
    add(s.windowMs < safeTime(s.states.at(-1)!.valid, c, book), 'not enough time for the action');
  } else add(s.windowMs < 700, 'not enough time to answer');
  return out;
}
