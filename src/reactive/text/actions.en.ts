import type { ActionId } from '../core/actions';
import type { ActionText } from './actions.uk';

const a = (name: string, steps: string, mistake: string): ActionText => ({ name, other: '', steps, mistake });
export const actions: Record<ActionId, ActionText> = {
  'inside-touch': a('Inside Touch', 'Touch the ball with the inside of the foot and send it slightly across, under the other foot.', 'A kick instead of a soft touch.'),
  'outside-touch': a('Outside Touch', 'Turn the toe in and push the ball away with the outer edge of the foot.', 'The ball runs further than one step.'),
  'sole-roll': a('Sole Roll', 'Put the sole on the ball and roll it sideways in front of you. Keep the standing leg slightly bent.', 'The whole weight goes on the ball.'),
  'pull-back': a('Pull Back', 'Stop the ball with the sole and pull it towards you while the standing foot steps back.', 'Eyes only on the ball and a body leaning back.'),
  'v-pull': a('V-Pull', 'Pull the ball back with the sole and take it the other way with the inside of the same foot. The ball draws the letter V.', 'A pause between the pull and the exit.'),
  'l-turn': a('L-Turn', 'Pull the ball back with the sole and pass it behind the standing leg with the inside of the same foot. The path looks like the letter L.', 'The standing foot is too close to the ball.'),
  'cruyff-turn': a('Cruyff Turn', 'Swing as if to pass, drag the ball behind the standing leg with the toe and turn after it.', 'The ball hits the standing leg.'),
  'inside-cut': a('Inside Cut', 'While dribbling, change direction with the inside of the foot. Shorten the step before it.', 'Changing direction on straight legs.'),
  'outside-cut': a('Outside Cut', 'While dribbling, push the ball the other way with the outside of the foot and drive off the standing leg.', 'The body stays behind the ball.'),
  'body-feint': a('Body Feint', 'Drop the shoulder to one side as if going there and take the ball to the other.', 'Only the head moves, the shoulders do not.'),
  'step-over': a('Step Over', 'Circle the foot around the front of the ball without touching it, shift the weight and leave with the other foot.', 'The foot is too high and the ball has stopped.'),
  'ball-stop': a('Ball Stop', 'Slow down in one or two short steps and put the sole softly on the ball.', 'Hard braking on a straight leg.'),
  'change-direction': a('Change of Direction', 'Shorten the step, lower the hips and take the ball the other way in any manner you like.', 'The ball leaves first and the body turns later.'),
  'left-foot': a('Left Foot Dribbling', 'Dribble with short touches of the left foot only.', 'One touch every few steps.'),
  'right-foot': a('Right Foot Dribbling', 'Dribble with short touches of the right foot only.', 'One touch every few steps.'),
  alternating: a('Alternating Feet', 'Pass the ball between the insides of your feet and move forward little by little.', 'Straight legs and the ball too far away.'),
  accelerate: a('Controlled Acceleration', 'Take 2 or 3 quicker steps with the ball away from the phone and get it back under control.', 'A full sprint with the ball metres ahead.'),
  decelerate: a('Controlled Deceleration', 'Slow down smoothly over 3 or 4 short steps and keep the ball close.', 'Stopping in one step.'),
  shielding: a('Shielding Movement', 'Stand sideways between the ball and an imagined opponent and keep the ball on the far foot.', 'The ball is on the opponent’s side.'),
  'free-dribble': a('Free Dribbling', 'Dribble any way you like and lift your head often.', 'Eyes always on the ball.'),
};
