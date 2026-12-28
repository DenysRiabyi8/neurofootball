import type { Shape, SignalColor } from '@/types';

export const BUILT_IN_ACTIONS = [
  'dribble', 'stop', 'feint', 'turn', 'switchFoot', 'accelerate', 'changeDirection', 'soleRoll',
  'leftFoot', 'rightFoot', 'pass', 'touch',
] as const;
export type BuiltInAction = (typeof BUILT_IN_ACTIONS)[number];
/** Commands offered in the constructor. */
export const COMMAND_ACTIONS: BuiltInAction[] = ['feint', 'turn', 'accelerate', 'stop', 'switchFoot', 'changeDirection', 'soleRoll', 'dribble', 'pass'];

export const SIGNAL_COLORS: SignalColor[] = ['green', 'red', 'blue', 'yellow', 'violet', 'orange'];

/** Each color always has its own symbol, so signals work without color vision. */
export const COLOR_SHAPE: Record<SignalColor, Shape> = {
  green: 'circle', red: 'square', blue: 'triangle', yellow: 'diamond', violet: 'star', orange: 'cross',
};
export const SHAPES: Shape[] = ['circle', 'square', 'triangle', 'diamond', 'star', 'cross'];

/** `bg` fills the whole screen, `ink` is the symbol on top of it. Contrast is at least 4.5:1. */
export const SIGNAL_HEX: Record<SignalColor, { bg: string; ink: string }> = {
  green: { bg: '#0B7A4B', ink: '#FFFFFF' },
  red: { bg: '#D22F2F', ink: '#FFFFFF' },
  blue: { bg: '#1F5FE8', ink: '#FFFFFF' },
  yellow: { bg: '#FFC928', ink: '#151622' },
  violet: { bg: '#6A3DF0', ink: '#FFFFFF' },
  orange: { bg: '#FF8A3D', ink: '#151622' },
};
