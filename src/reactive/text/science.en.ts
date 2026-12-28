import type { science as uk } from './science.uk';

export const science: typeof uk = {
  answers: [
    ['Which abilities matter most?', 'In sport, changing direction without a signal and reacting to a signal are different skills. Experienced players read the situation more accurately. Laboratory tests of thinking are linked to playing level more weakly and not always.'],
    ['Which methods have the best evidence?', 'Small-sided games and reactive drills improved reactive agility in small studies of players. Training with the ball and decisions together improved some football tests, but not all.'],
    ['What can a phone screen do?', 'Show an unpredictable signal, a rule or a change. It does not replace a real opponent: arrows and colours tell strong and weaker players apart less well than human movement does.'],
    ['How to combine decisions with the ball?', 'Ball work and decisions compete for attention. The more familiar the technique, the easier it is to combine them. So simple actions come first, and difficulty grows separately.'],
    ['How much to train?', 'There is no proven dose for such exercises. The length of rounds and rest is a decision of this app. Studies with movement lasted 6 or 7 weeks.'],
    ['How to make it harder?', 'Mixing tasks helps to keep a skill longer, but in real training the effect is small. The accuracy limits in the app are product decisions, not science.'],
    ['What can be measured?', 'Touches: accuracy and time. Time depends on the device, so compare it only with your own. The phone does not see movements with the ball.'],
    ['Will it help in a match?', 'Unknown. Thinking exercises on a screen mostly improve the exercises themselves, not the game. The best way to the game is a ball, an opponent and a team.'],
  ],
  features: {
    'dynamic-space': 'The player looks for an open direction, and several decisions are right. This follows the ecological approach, where a decision is part of the movement. Whether this very exercise transfers to the game was not tested.',
    'decision-override': 'People really do change decisions after a movement has started. Stop signals and changes of action are well studied in the laboratory. An unplanned change of direction loads the knee more, so the tempo stays moderate.',
    'priority-reaction': 'Extra signals slow the answer, and changing the task has a cost. Both effects are repeated reliably in the laboratory.',
    'late-decision': 'An unknown moment of the signal prevents guessing. Time and accuracy always compete. The shortest action time comes from your calibration.',
    'rule-shift': 'Switching between rules is a separate part of controlling actions. The switch cost is measured as a difference in time.',
    'fake-signal': 'Not starting an action and stopping a started one rely on different mechanisms, so they are counted apart. Inhibition training on a screen transfers little to other tasks.',
    'chaos-football': 'Movement, ball and decisions together helped in some football tests. The set of rules itself was made for this app.',
  },
  limits: ['It does not see movements, the ball or technique.', 'It does not know when you really started to move.', 'It does not replace an opponent, teammates or a coach.', 'It has no norms for age or playing level.', 'Level limits, round length and distance to the screen were chosen by the developers, not by studies.'],
};
