import type { Shape, SignalColor } from '@/types';

export type Tone = 'low' | 'high' | 'double' | 'rise';
/** 0 is up/forward, every step turns 45 degrees clockwise. */
export type Dir = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;

export type Visual =
  | { t: 'digits'; v: string }
  | { t: 'shape'; shape: Shape; color?: SignalColor; framed?: boolean }
  | { t: 'arrows'; dirs: Dir[]; inverse?: boolean }
  | { t: 'text'; v: string }
  | { t: 'sound'; tone: Tone }
  | { t: 'actions'; ids: string[] }
  | { t: 'pair'; items: Visual[] };

export interface Placed { visual: Visual; x: number; y: number; size: number }

export interface RuleRow { signal: Visual; actions: string[] }
export type RuleTitle = 'rules' | 'newRule' | 'goRule' | 'ruleA' | 'ruleB' | 'priorityColor' | 'priorityShape' | 'prioritySound' | 'priorityScreen';
export interface RuleBlock { title: RuleTitle; rows: RuleRow[] }

export type Token = { t: 'digits'; v: string } | { t: 'shape'; shape: Shape; color?: SignalColor };
export const tokenKey = (k: Token) => (k.t === 'digits' ? k.v : `${k.shape}:${k.color ?? ''}`);

export interface ReviewItem { visual: Visual; answer?: Visual }

export interface TouchTarget {
  id: number;
  x: number; y: number;
  /** Diameter as a share of the shorter stage side. */
  size: number;
  state: 'idle' | 'on' | 'decoy' | 'ok' | 'bad';
  /** Horizontal and vertical swing in stage shares, for moving targets. */
  sway?: { ax: number; ay: number; period: number; phase: number };
}

export interface Body { id: number; x: number; y: number; vx: number; vy: number; r: number }
export interface FieldWorld { w: number; h: number; bodies: Body[] }

export interface Runner2D extends Body { tx: number; ty: number; team: 0 | 1 | 2; label?: string }
export interface PitchWorld {
  w: number; h: number;
  bodies: Runner2D[];
  ball: { x: number; y: number; visible: boolean } | null;
}

export type SelectMode = 'memorise' | 'track' | 'select' | 'reveal';

export type View =
  | { kind: 'blank'; note?: 'ball' | 'ready' | 'approach'; remainMs?: number }
  | { kind: 'countdown'; n: number }
  | { kind: 'rest'; untilMs: number; round: number; rounds: number }
  | { kind: 'signal'; visual: Visual; hint?: string[] }
  | { kind: 'scatter'; items: Placed[] }
  | { kind: 'rules'; blocks: RuleBlock[]; waitForUser: boolean }
  | { kind: 'memorise'; tokens: Token[] }
  | { kind: 'recall'; pad: Token[]; length: number; reverse: boolean; ordered: boolean; ask?: 'centre' | 'edges' }
  | { kind: 'keypad'; limitMs?: number; startedAt: number }
  | { kind: 'review'; items: ReviewItem[] }
  | { kind: 'feedback'; ok: boolean; correct?: Visual }
  | { kind: 'targets'; targets: TouchTarget[] }
  | { kind: 'go'; visual: Visual | null; flash?: 'ok' | 'bad' }
  | { kind: 'choice'; signal: Visual | null; options: string[]; need: number; chosen: string[]; flash?: 'ok' | 'bad'; priority?: RuleTitle }
  | { kind: 'peripheral'; centre: string | null; items: Placed[] }
  | { kind: 'field'; world: FieldWorld; mode: SelectMode; targets: number[]; selected: number[]; need: number }
  | {
      kind: 'pitch'; world: PitchWorld; mode: SelectMode; targets: number[]; selected: number[]; need: number;
      question: 'memorise' | 'track' | 'players' | 'ball' | 'free';
    };

export type Input =
  | { t: 'tap' }
  | { t: 'target'; id: number }
  | { t: 'option'; id: string }
  | { t: 'pick'; id: number }
  | { t: 'confirm' }
  | { t: 'number'; value: number | null }
  | { t: 'tokens'; tokens: Token[] }
  | { t: 'review'; missed: number[] | null };

export type Cue = 'scan' | 'count' | 'go' | 'ok' | 'bad' | 'rule' | 'approach' | 'rest' | 'finish' | Tone;
export type Speech =
  | { t: 'actions'; ids: string[] }
  | { t: 'math'; text: string }
  | { t: 'phrase'; id: RuleTitle | 'recall' | 'rest' };
