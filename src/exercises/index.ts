import type { Play } from '@/engine/run';
import type { ExerciseId } from '@/types';
import { play as audioVisual } from './audio-visual-reaction';
import { play as ballDecision } from './ball-decision';
import { play as ballMath } from './ball-math';
import { play as ballMemory } from './ball-memory';
import { play as choice } from './choice-reaction';
import { play as football } from './football-tracking';
import { play as goNoGo } from './go-no-go';
import { play as mot } from './multiple-object-tracking';
import { play as peripheral } from './peripheral-vision';
import { play as reactionTouch } from './reaction-touch';
import { play as ruleSwitching } from './rule-switching';
import { play as scanColors } from './scan-colors';
import { play as scanDirection } from './scan-direction';
import { play as scanMemory } from './scan-memory';
import { play as scanNumbers } from './scan-numbers';

export const PLAY: Record<ExerciseId, Play> = {
  'scan-numbers': scanNumbers,
  'scan-colors': scanColors,
  'scan-direction': scanDirection,
  'scan-memory': scanMemory,
  'ball-math': ballMath,
  'ball-memory': ballMemory,
  'ball-decision': ballDecision,
  'rule-switching': ruleSwitching,
  'multiple-object-tracking': mot,
  'football-tracking': football,
  'peripheral-vision': peripheral,
  'reaction-touch': reactionTouch,
  'go-no-go': goNoGo,
  'choice-reaction': choice,
  'audio-visual-reaction': audioVisual,
};
