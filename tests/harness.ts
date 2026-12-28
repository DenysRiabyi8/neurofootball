import { defaultSettings } from '@/config/exercises';
import { DEFAULT_PREFS } from '@/config/defaults';
import { Run, type RunOptions } from '@/engine/run';
import type { FrameSource } from '@/engine/scheduler';
import { type Cue, type Input, type Runner2D, type Token, tokenKey, type Tone, type View, type Visual } from '@/engine/views';
import { PLAY } from '@/exercises';
import type { ExerciseId, ExerciseSettings, Level } from '@/types';
import { seeded } from '@/utils/rng';

export class FakeFrames implements FrameSource {
  ts = 1000;
  private cb: ((ts: number) => void) | null = null;
  request(cb: (ts: number) => void) {
    this.cb = cb;
    return 1;
  }
  cancel() {
    this.cb = null;
  }
  get pending() {
    return this.cb !== null;
  }
  frame(dt = 1000 / 60) {
    this.ts += dt;
    const cb = this.cb;
    this.cb = null;
    cb?.(this.ts);
  }
}

export const flush = () => new Promise<void>((r) => setImmediate(r));

export type Bot = (run: Run, view: View, cues: Cue[]) => Input | null;

/** Runs a real exercise on simulated time. The bot sees only what the player sees and hears. */
export async function simulate(id: ExerciseId, level: Level, bot: Bot | null, o: Partial<ExerciseSettings> = {}, opts: Partial<RunOptions> & { reactionMs?: number; maxMs?: number } = {}) {
  const frames = new FakeFrames();
  const cues: Cue[] = [];
  const views: View[] = [];
  const run = new Run({
    settings: { ...defaultSettings(id, level), ...o },
    prefs: DEFAULT_PREFS, rng: seeded(level * 97 + id.length), frames,
    onCue: (c) => cues.push(c), ...opts,
  });
  let finished = false;
  let error: unknown = null;
  run.play(PLAY[id]).then(() => (finished = true), (e) => ((error = e), (finished = true)));
  let seen = -1;
  let since = 0;
  const reaction = opts.reactionMs ?? 300;
  const limit = opts.maxMs ?? 15 * 60_000;
  while (!finished && run.now() < limit) {
    if (run.version !== seen) {
      seen = run.version;
      since = frames.ts;
      views.push(run.view);
    }
    if (frames.ts - since >= reaction && bot) {
      const input = bot(run, run.view, cues);
      if (input) {
        since = frames.ts;
        run.send(input, frames.ts);
        await flush();
      }
    }
    frames.frame();
    await flush();
  }
  if (error) throw error;
  return { run, views, cues, finished, frames };
}

const TONES: Cue[] = ['low', 'high', 'double', 'rise'];
const same = (a: Visual, b: Visual) => JSON.stringify(a) === JSON.stringify(b);

/** Solves every exercise from the views and sounds alone. */
export function perfectBot(): Bot {
  let rules: Extract<View, { kind: 'rules' }>['blocks'] = [];
  let memory: Token[] = [];
  let centre: string | null = null;
  let problem = '';
  let targets: number[] = [];
  let lastView: View | null = null;
  const queue: Input[] = [];

  const lookup = (v: Visual, title?: string) =>
    rules.filter((b) => !title || b.title === title).flatMap((b) => b.rows).find((r) => same(r.signal, v))?.actions[0];

  return (_run, view, cues) => {
    const fresh = view !== lastView;
    lastView = view;
    if (fresh) queue.length = 0;
    switch (view.kind) {
      case 'rest': return { t: 'confirm' };
      case 'rules':
        rules = view.blocks;
        return view.waitForUser ? { t: 'confirm' } : null;
      case 'signal':
        if (fresh && view.visual.t === 'text') problem = view.visual.v;
        if (fresh && (view.visual.t === 'digits' || view.visual.t === 'shape')) memory.push(view.visual as Token);
        return null;
      case 'memorise':
        memory = [...view.tokens];
        return null;
      case 'peripheral':
        if (view.items.length) {
          memory = view.items.map((i) => i.visual as Token);
          centre = view.centre;
        }
        return null;
      case 'recall': {
        if (view.ask === 'centre') return { t: 'tokens', tokens: [{ t: 'digits', v: centre! }] };
        const tokens = view.reverse ? [...memory].reverse() : memory;
        memory = [];
        return { t: 'tokens', tokens };
      }
      case 'keypad': return { t: 'number', value: evaluate(problem) };
      case 'review': return { t: 'review', missed: [] };
      case 'targets': {
        const on = view.targets.find((t) => t.state === 'on');
        return on ? { t: 'target', id: on.id } : null;
      }
      case 'go': {
        if (!view.visual) return null;
        const go = rules[0]!.rows.find((r) => r.actions[0] === 'GO')!.signal;
        return go.t === 'pair' && go.items.some((i) => same(i, view.visual!)) ? { t: 'tap' } : null;
      }
      case 'choice': {
        if (!view.signal || view.flash) return null;
        if (fresh && !view.chosen.length) {
          const tone = [...cues].reverse().find((c) => TONES.includes(c)) as Tone;
          const s = view.signal;
          const ids: (string | undefined)[] = [];
          if (view.priority === 'prioritySound') ids.push(lookup({ t: 'sound', tone }));
          else if (view.priority === 'priorityScreen') ids.push(lookup(s));
          else if (view.need === 2) ids.push(lookup({ t: 'sound', tone }), lookup(s));
          else if (s.t === 'text') ids.push(lookup({ t: 'sound', tone }));
          else if (s.t === 'shape' && rules.length === 2)
            ids.push(s.framed ? lookup({ t: 'shape', shape: s.shape, framed: true }) : lookup({ t: 'shape', shape: 'circle', color: s.color }));
          else ids.push(lookup(s));
          view.options.length && ids.forEach((id) => queue.push({ t: 'option', id: id! }));
        } else if (view.chosen.length === 1 && view.need === 2 && fresh) {
          const tone = [...cues].reverse().find((c) => TONES.includes(c)) as Tone;
          queue.push(...[lookup({ t: 'sound', tone }), lookup(view.signal)].filter((x) => x !== view.chosen[0]).map((id) => ({ t: 'option', id: id! }) as Input));
        }
        return queue.shift() ?? null;
      }
      case 'field':
      case 'pitch': {
        if (view.mode === 'memorise') targets = [...view.targets];
        if (view.mode !== 'select') return null;
        let want = targets;
        if (view.kind === 'pitch' && view.question === 'ball') want = [holder(view)];
        if (view.kind === 'pitch' && view.question === 'free') want = [freest(view.world.bodies)];
        const next = want.find((id) => !view.selected.includes(id));
        return next === undefined ? { t: 'confirm' } : { t: 'pick', id: next };
      }
      default: return null;
    }
  };
}

function holder(view: Extract<View, { kind: 'pitch' }>) {
  const ball = view.world.ball!;
  return [...view.world.bodies].sort((a, b) => Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0]!.id;
}

function freest(bodies: Runner2D[]) {
  const foes = bodies.filter((b) => b.team === 2);
  const room = (m: Runner2D) => Math.min(...foes.map((d) => Math.hypot(d.x - m.x, d.y - m.y)));
  return bodies.filter((b) => b.label).sort((a, b) => room(b) - room(a))[0]!.id;
}

export function evaluate(text: string): number {
  const js = text.replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/');
  return Function(`return ${js}`)() as number;
}

export { tokenKey };
