import type { science as uk } from './science.uk';

export const science: typeof uk = {
  answers: [
    ['Is it better to learn in game-like conditions?', 'Reviews support self-exploration in game-like situations, although plain repetition improves technique as well. In studies of team sports technique grew similarly with both approaches, while tactics gained more often from the varied one. Almost all of this comes from games with partners and opponents, not from solo work.'],
    ['Does looking around help?', 'Players who scan more often before they receive the ball act successfully slightly more often. Still, one study found no difference between the super elite and the elite. Nobody has shown that screen exercises carry over to the pitch.'],
    ['Does variability work?', 'A mixed order of tasks helps to keep a skill, but the effect depends on age and experience. Differential learning has promising yet uneven evidence.'],
    ['What should you focus on while moving?', 'A 2021 meta-analysis advised focusing on the effect of the movement and not on the body. After a correction for reporting bias, a 2024 analysis found almost no advantage. The hints here speak about the situation, but we promise no benefit from that.'],
    ['Do score and time change decisions?', 'Yes, teams change possession and risk with the score in matches. That a score sign on a phone trains this skill is an assumption of the app.'],
    ['Why is the defensive movement so calm?', 'In a video analysis of anterior cruciate ligament injuries almost a third happened while winning the ball back. Unexpected changes of direction also raise the load on the knee. So there are only short side steps here and enough time.'],
  ],
  features: {
    'pressure-escape': 'Decisions depend on the distance to the opponent and on free space. Signs on a screen only stand for pressure and do not replace the movement of a real opponent. Levels and times are decisions of the app.',
    'tempo-control': 'A change of rhythm is a part of dribbling past players and of keeping the ball. We found no direct studies of tempo training with phone signals.',
    'protect-progress': 'Ecological dynamics describes a decision as a choice among the possibilities a situation offers. The exercise builds this choice without an opponent, so there is no physical duel.',
    'opportunity-window': 'A chance to dribble or pass exists for a limited time. Studies of 1v1 connect decisions with the space around, but windows on a screen have not been tested.',
    'risk-reward': 'Score and time change how teams behave in matches. There are no invented probabilities and no rating of your tactics here, only a context for the choice.',
    'transition-play': 'The first seconds after a loss matter in matches. The app trains switching between tasks, not team counter-pressing.',
    'game-flow': 'Joins all mechanics in one continuous flow. The order of situations follows the logic of the game, not match statistics.',
  },
  limits: ['The behaviour and feints of a real opponent.', 'Physical contact and duels.', 'Partners, their runs and communication.', 'The path of a pass and receiving the ball from someone.', 'Two teams moving in space.', 'The way you and an opponent adapt to each other.', 'The app does not know where you stand or what you did with the ball.'],
};
