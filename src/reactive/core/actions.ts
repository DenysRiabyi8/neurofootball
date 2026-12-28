import type { ActionKind, Answer, Calibration, Dir, OwnAction, ReactiveAction } from './types';
import { DIRS } from './types';

export const ACTION_IDS = [
  'inside-touch', 'outside-touch', 'sole-roll', 'pull-back', 'v-pull', 'l-turn', 'cruyff-turn', 'inside-cut', 'outside-cut', 'body-feint',
  'step-over', 'ball-stop', 'change-direction', 'left-foot', 'right-foot', 'alternating', 'accelerate', 'decelerate', 'shielding', 'free-dribble',
] as const;
export type ActionId = (typeof ACTION_IDS)[number];

const a = (kind: ActionKind, level: 1 | 2 | 3, space: number, ms: number, combo = false) => ({ kind, level, space, ms, combo });
/** Times are rough product values. The player's calibration scales them. */
const LIBRARY: Record<ActionId, Omit<ReactiveAction, 'id'>> = {
  'inside-touch': a('touch', 1, 2, 1000, true), 'outside-touch': a('touch', 1, 2, 1000, true), 'sole-roll': a('touch', 1, 2, 1200, true),
  'pull-back': a('touch', 1, 2, 1300), 'v-pull': a('turn', 2, 2, 1600), 'l-turn': a('turn', 3, 3, 2000), 'cruyff-turn': a('turn', 3, 3, 2000),
  'inside-cut': a('cut', 2, 3, 1500, true), 'outside-cut': a('cut', 2, 3, 1500, true), 'body-feint': a('feint', 1, 2, 1400, true), 'step-over': a('feint', 2, 2, 1700, true),
  'ball-stop': a('stop', 1, 2, 1000), 'change-direction': a('turn', 1, 3, 1600), 'left-foot': a('dribble', 1, 3, 1500, true), 'right-foot': a('dribble', 1, 3, 1500, true),
  alternating: a('dribble', 1, 2, 1500), accelerate: a('run', 2, 5, 2000), decelerate: a('run', 2, 5, 2000), shielding: a('shield', 2, 2, 2000), 'free-dribble': a('dribble', 1, 3, 1500),
};
export const ACTIONS: ReactiveAction[] = ACTION_IDS.map((id) => ({ id, ...LIBRARY[id] }));
export const isActionId = (x: string): x is ActionId => x in LIBRARY;

export const fromOwn = (o: OwnAction): ReactiveAction => ({ id: o.id, kind: 'touch', level: o.level, space: 3, ms: o.ms, combo: o.combo });
export const actionBook = (own: OwnAction[] = []) => new Map([...ACTIONS, ...own.map(fromOwn)].map((x) => [x.id, x]));

/** Pools without a choice of the player: from simple touches to feints and cuts. */
const DEFAULTS: Record<1 | 2 | 3, ActionId[]> = {
  1: ['sole-roll', 'body-feint', 'inside-touch'],
  2: ['body-feint', 'step-over', 'outside-cut', 'sole-roll'],
  3: ['step-over', 'inside-cut', 'outside-cut', 'body-feint'],
};

export interface ActionNeed { level: 1 | 2 | 3; count: number; combo: boolean }
/** Chosen actions that fit the task, filled up with standard ones. */
export function actionPool(chosen: string[], book: Map<string, ReactiveAction>, { level, count, combo }: ActionNeed): ReactiveAction[] {
  const fits = (id: string) => {
    const x = book.get(id);
    return x && (!combo || x.combo) ? [x] : [];
  };
  const own = [...new Set(chosen)].flatMap(fits);
  const more = DEFAULTS[level].flatMap(fits).filter((x) => !own.includes(x));
  return own.length >= count ? own : [...own, ...more].slice(0, Math.max(count, own.length));
}

export interface Parts { dir: Dir | null; action: string | null; foot: 'left' | 'right' | null; word: 'stop' | 'keep' | 'go' | null }
export function parts(answer: Answer): Parts {
  const out: Parts = { dir: null, action: null, foot: null, word: null };
  for (const p of answer.split('+')) {
    if (p.startsWith('act:')) out.action = p.slice(4);
    else if (p.startsWith('foot:')) out.foot = p.slice(5) as 'left' | 'right';
    else if ((DIRS as readonly string[]).includes(p)) out.dir = p as Dir;
    else out.word = p as 'stop' | 'keep' | 'go';
  }
  return out;
}
export const act = (id: string): Answer => `act:${id}`;
export const combo = (dir: Dir, id: string): Answer => `${dir}+act:${id}`;

const SIMPLE_MS = 1800;
/** Time for the movement itself in the player's own tempo. */
export function moveTime(answer: Answer, c: Calibration, book: Map<string, ReactiveAction>) {
  const p = parts(answer);
  const own = p.action ? (book.get(p.action)?.ms ?? SIMPLE_MS) : 0;
  const base = p.dir ? SIMPLE_MS * (p.dir === 'back' ? 1.2 : 1) : p.action ? 0 : p.word === 'keep' ? 900 : p.word === 'stop' ? 1200 : 1500;
  // An action on the way adds only a part of its time
  return Math.round((p.dir ? base + own * 0.4 : base + own) * (c.moveMs / SIMPLE_MS));
}
