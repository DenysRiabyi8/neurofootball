import type { Run } from '@/engine/run';
import type { Cue, ReviewItem, RuleBlock, Speech, View } from '@/engine/views';

interface StreamOptions<S> {
  every: readonly [number, number];
  showMs: number;
  next: (history: S[]) => S;
  view: (signal: S) => View;
  review: (signal: S) => ReviewItem;
  cue?: (signal: S) => Cue | null;
  speech?: (signal: S) => Speech | null;
  /** Beep before the picture appears. */
  leadMs?: number;
  /** Called between signals. Returns true when it showed something and the timetable must shift. */
  between?: () => Promise<boolean>;
}

/**
 * Signals at random moments while the player works with the ball,
 * then a review where he marks the ones he missed.
 */
export async function ballStream<S>(run: Run, o: StreamOptions<S>) {
  const showMs = run.tempo(o.showMs);
  const history: S[] = [];
  let at = run.now() + run.random([1500, 2800]);
  run.show({ kind: 'blank', note: 'ball' }, 'stimulus');

  // The first signal always comes, even in the shortest round.
  while (!history.length || at + showMs <= run.roundEndsAt) {
    if (o.between && (await o.between())) {
      at = Math.max(at, run.now() + run.random([1500, 2600]));
      run.show({ kind: 'blank', note: 'ball' }, 'stimulus');
      if (history.length && at + showMs > run.roundEndsAt) break;
    }
    const signal = o.next(history);
    history.push(signal);
    const cue = o.cue ? o.cue(signal) : 'scan';
    if (o.leadMs) {
      await run.waitUntil(at - o.leadMs);
      if (cue) run.cue(cue);
    }
    await run.waitUntil(at);
    if (!o.leadMs && cue) run.cue(cue);
    run.show(o.view(signal), 'stimulus');
    const speech = o.speech?.(signal);
    if (speech) run.say(speech);
    await run.waitUntil(at + showMs);
    run.show({ kind: 'blank', note: 'ball' }, 'stimulus');
    at += Math.max(run.tempo(run.random(o.every)), showMs + 400);
  }
  await run.waitUntil(Math.min(run.roundEndsAt, run.now() + 1500));
  await selfReview(run, history.map(o.review));
}

export async function selfReview(run: Run, items: ReviewItem[]) {
  run.countSignal(items.length);
  run.cue('approach');
  run.show({ kind: 'review', items }, 'response');
  const answer = await run.input({ accept: (i) => i.t === 'review' });
  const missed = answer?.input.t === 'review' ? answer.input.missed : null;
  if (missed === null) {
    run.setSource('none');
    return;
  }
  run.setSource('self');
  items.forEach((_, i) => run.record({ kind: missed.includes(i) ? 'missed' : 'correct' }));
}

/** Rules before the round: the player starts when ready. */
export async function introduceRules(run: Run, blocks: RuleBlock[]) {
  run.show({ kind: 'rules', blocks, waitForUser: true }, 'stimulus');
  await run.input({ accept: (i) => i.t === 'confirm' });
  run.beginTimer();
}

/** New rule in the middle of the round: readable from a distance, goes away by itself. */
export async function announceRule(run: Run, block: RuleBlock, ms = 4500) {
  run.cue('rule');
  run.say({ t: 'phrase', id: block.title });
  run.show({ kind: 'rules', blocks: [block], waitForUser: false }, 'stimulus');
  await run.wait(ms);
}

/** Fires at random moments inside the given interval. */
export function switchTimer(run: Run, every: readonly [number, number]) {
  let next = run.now() + run.random(every);
  return () => {
    if (run.now() < next) return false;
    next = run.now() + run.random(every);
    return true;
  };
}
