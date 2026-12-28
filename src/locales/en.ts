import type { ExerciseId } from '@/types';
import type { Dict, ExerciseText } from './uk';

const pl = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const selfRecord = 'After the round the app shows every signal. Tap the ones you missed or got wrong. This is your own assessment: the phone cannot see your work with the ball.';
const ballPrep = 'A ball, about 3 × 3 metres of free space and a stand or tripod for the phone.';
const front = 'Put the phone in front of you at chest height or lower, 1–3 metres away. Fix it so the ball cannot knock it over.';
const hand = 'Hold the phone with both hands or lay it on a table, 30–40 cm from your eyes.';
const reactionPlace = 'In touch mode hold the phone in your hands. With a ball, put it in front of you, 1–3 metres away.';

const exercises: Record<ExerciseId, ExerciseText> = {
  'scan-numbers': {
    name: 'Scan Numbers', short: 'Turn your head on the beep and read the digits without stopping the ball.', goal: 'Learn to lift your eyes off the ball and quickly read what is behind you.',
    prepare: ballPrep, place: 'Fix the phone beside or behind you, 2–3 metres away, at chest height.', screen: 'A short beep first, then large white digits on a dark screen.',
    steps: ['Stand with your back or side to the phone.', 'Take short touches with both feet and look ahead.', 'On the beep turn your head, read the digits and say them aloud.', 'Look back at once and wait for the next signal.'],
    record: selfRecord, mistakes: ['Keep the ball moving while you look.', 'Turn your head, not your whole body.', 'Do not keep watching the phone, wait for the beep.'],
  },
  'scan-colors': {
    name: 'Scan Colors', short: 'Every color means its own action with the ball.', goal: 'Recognise a signal fast and switch to the right technical action.',
    prepare: ballPrep, place: 'Fix the phone beside or behind you, 2–3 metres away.', screen: 'After the beep the whole screen turns one color with a large symbol. Every color has its own symbol.',
    steps: ['Remember which action each color means.', 'Dribble at an easy pace.', 'On the beep look at the screen and do the action at once.', 'On level 5 the meanings change. The new rule appears on the screen.'],
    record: selfRecord, mistakes: ['Do not guess when you did not see the color.', 'Do not stand still waiting for a signal.', 'Do not learn five colors at once, start with two.'],
  },
  'scan-direction': {
    name: 'Scan Direction', short: 'The arrow shows where to take the ball.', goal: 'Stay oriented in space and change direction right after a glance.',
    prepare: 'A ball, 5 × 5 metres of free space and a stand for the phone. Cones help to mark directions but are optional.', place: 'Put the phone at the edge of the area. Your starting point is the centre, 2–3 metres from it.', screen: 'After the beep a large arrow appears. An inverse command has an orange screen and the word “Opposite”.',
    steps: ['Stand in the centre facing the phone. This is your starting position.', 'Up means forward, towards the phone. Down means back. Left and right are your own sides.', 'On the beep look at the screen and take the ball 2–3 metres that way.', 'Return to the centre and face the phone again.', '“Opposite” means go the other way.'],
    record: selfRecord, mistakes: ['Read the direction from the starting position, not from where you face now.', 'Do not forget to return to the centre.', 'Do not stare at the ball for the whole change of direction.'],
  },
  'scan-memory': {
    name: 'Scan Memory', short: 'Collect signals one by one and repeat the whole sequence.', goal: 'Keep what you saw in memory while your feet work with the ball.',
    prepare: ballPrep, place: 'Fix the phone beside or behind you, 2–3 metres away.', screen: 'Digits appear one at a time, on level 5 also colors and symbols. Then the answer screen opens.',
    steps: ['Work with the ball and look ahead.', 'On every beep look at the screen and remember the signal.', 'After the double beep come up to the phone.', 'Enter the sequence. On level 4 enter it backwards.'],
    record: 'The app compares your sequence with the one shown. Every correct position scores.', mistakes: ['Do not stop the ball to memorise.', 'Check the order: level 4 is backwards.', 'Do not write the signals down.'],
  },
  'ball-math': {
    name: 'Ball & Math', short: 'Do sums in your head while working with the ball.', goal: 'Keep a clean touch while your attention is on another task.',
    prepare: ballPrep, place: front, screen: 'A sum appears for a few seconds and disappears. It can also be read aloud. Later a keypad opens.',
    steps: ['Start dribbling on the spot or sole touches.', 'Read or hear the sum and solve it without stopping.', 'On the double beep stop the ball and come up to the phone.', 'Enter the answer. On level 5 time to answer is limited.'],
    record: 'The app checks every answer you enter.', mistakes: ['Do not stop the ball while counting.', 'Do not type the answer on the run.', 'If your touch falls apart, lower the level.'],
  },
  'ball-memory': {
    name: 'Ball & Memory', short: 'Memorise a set of symbols and hold it while working with the ball.', goal: 'Keep information longer under physical load.',
    prepare: ballPrep, place: front, screen: 'A set of digits, colors and symbols, then a timer for ball work, then the answer screen.',
    steps: ['Look at the set and remember its order.', 'When it disappears, work with the ball until the beep.', 'On the double beep come up to the phone.', 'Repeat the symbols in order. On level 5 enter them backwards.'],
    record: 'The app compares your order with the one shown.', mistakes: ['Do not stand during the pause, keep working with the ball.', 'Remember the order, not only the symbols.'],
  },
  'ball-decision': {
    name: 'Ball & Decision', short: 'Carry out technical commands as soon as they appear.', goal: 'Shorten the time between a command and your action.',
    prepare: ballPrep, place: front, screen: 'The name of an action in large letters. Level 4 gives two actions in a row, level 5 a color and symbol instead of the name.',
    steps: ['Dribble at an easy pace.', 'See or hear the command and do it at once.', 'Go back to dribbling and wait for the next one.', 'You can add your own commands in the exercise settings.'],
    record: selfRecord, mistakes: ['Do not guess the command in advance.', 'Do the full action, do not just hint at it.', 'Keep the order in combinations.'],
  },
  'rule-switching': {
    name: 'Rule Switching', short: 'The same signals, but their meaning changes.', goal: 'Drop an old rule quickly and switch to the new one.',
    prepare: ballPrep, place: front, screen: 'Color signals. During the exercise a sound plays and a new rule appears. On level 5 a frame around the symbol turns on rule B.',
    steps: ['Remember the action for each signal.', 'Work with the ball and react to signals.', 'When the rule changes, read it and act the new way.', 'On level 5 watch the frame: with a frame rule B applies.'],
    record: selfRecord, mistakes: ['Do not follow the old rule out of habit.', 'Do not rush the first signal after a change.'],
  },
  'multiple-object-tracking': {
    name: 'Object Tracking', short: 'Follow several targets among identical circles.', goal: 'Hold attention on several objects at once.',
    prepare: 'Only the phone. Choose a place without distractions.', place: hand, screen: 'Some circles are highlighted, then all of them look the same and move.',
    steps: ['Remember the highlighted circles.', 'Follow them while everything moves.', 'When it stops, tap the original targets.', 'Press “Check”.'],
    record: 'The app counts the targets you found. Circle speed adapts to your results.', mistakes: ['Do not jump between targets with your eyes, look at the centre between them.', 'If you lose one target, keep the others.'],
  },
  'football-tracking': {
    name: 'Football Tracking', short: 'Follow players and the ball on the pitch.', goal: 'Keep team-mates and the ball in your attention and spot the free one.',
    prepare: 'Only the phone.', place: hand, screen: 'A pitch with players. The ones to follow are highlighted, then everyone looks the same and moves.',
    steps: ['Remember the highlighted players.', 'Follow them through runs and passes.', 'When play stops, mark those players.', 'On levels 3–4 show who has the ball.', 'On level 5 choose the free team-mate: the one whose nearest opponent is farthest away.'],
    record: 'The app compares your answer with what happened on the pitch.', mistakes: ['Do not watch only the ball.', 'On level 5 judge the distance to the nearest opponent, not to you.'],
  },
  'peripheral-vision': {
    name: 'Peripheral Vision', short: 'Look at the centre and notice symbols at the edges.', goal: 'Notice more without moving your eyes.',
    prepare: 'Only the phone. It is harder on a tablet or in landscape.', place: hand, screen: 'A cross or a digit in the centre. Symbols flash briefly near the edges.',
    steps: ['Look at the centre and keep your eyes there.', 'Notice the symbols near the edges.', 'On levels 4–5 also remember the digit in the centre.', 'Choose what you saw on the answer screen.'],
    record: 'The app counts correct symbols. It cannot see where you look, so be honest with yourself.', mistakes: ['Do not search for symbols with your eyes.', 'Do not hold the phone too close.'],
  },
  'reaction-touch': {
    name: 'Reaction Touch', short: 'Tap the target as soon as it lights up.', goal: 'Notice a signal fast and hit it precisely.',
    prepare: 'Only the phone.', place: 'Lay the phone on a table, or hold it in one hand and tap with the other.', screen: 'Several grey circles. One of them turns blue. Level 5 adds false signals: orange with a cross.',
    steps: ['Keep a finger above the screen.', 'Tap the blue circle as fast as you can.', 'Do not tap grey or orange circles.'],
    record: 'The app measures the time from signal to tap, plus errors and misses.', mistakes: ['Do not tap at random: false taps lower accuracy.', 'Do not cover the screen with your hand.'],
  },
  'go-no-go': {
    name: 'Go / No-Go', short: 'React to allowed signals, hold back on forbidden ones.', goal: 'Stop an action that has almost started.',
    prepare: 'The phone. For ball mode also a ball and a stand.', place: reactionPlace, screen: 'Symbols appear one at a time. The rule is shown before the start.',
    steps: ['Remember which signals to act on.', 'Allowed signal: tap anywhere on the screen, or accelerate with the ball.', 'Forbidden signal: do nothing.', 'On level 5 the rule changes during the exercise.'],
    record: 'In touch mode the app counts extra reactions and missed signals separately. With a ball it is your own assessment.', mistakes: ['Do not tap on every signal.', 'Accuracy matters more than speed.'],
  },
  'choice-reaction': {
    name: 'Choice Reaction', short: 'Every signal has one correct action.', goal: 'Pick the right answer out of several, fast.',
    prepare: 'The phone. For ball mode also a ball and a stand.', place: reactionPlace, screen: 'A colored symbol at the top and action buttons below. The matching is shown before the start.',
    steps: ['Learn which action each signal means.', 'When a signal appears, press its action or do it with the ball.', 'On level 5 color and shape conflict. Without a frame follow the color, with a frame follow the shape.'],
    record: 'In touch mode the app measures time and checks the choice. With a ball it is your own assessment.', mistakes: ['Do not start before you have learned the rule.', 'Do not trade accuracy for speed.'],
  },
  'audio-visual-reaction': {
    name: 'Audio & Visual', short: 'Tell sounds and symbols apart and act by the rule.', goal: 'Combine what you hear with what you see.',
    prepare: 'The phone with sound on. Headphones make sounds clearer, but outdoors with a ball go without them.', place: reactionPlace, screen: 'A low, high or double sound and colored symbols. When only a sound plays, the screen shows a note.',
    steps: ['Listen to the sounds on the rules screen: tap them.', 'Choose the matching action for every signal.', 'On level 4 a sound and a symbol come together, do both actions.', 'On level 5 they conflict. The top line says which one to follow: sound or screen.'],
    record: 'In touch mode the app measures time and checks the choice. Wireless headphones add delay to the reaction time.', mistakes: ['Check that the phone is not muted.', 'On level 5 check every time what comes first.'],
  },
};

export const en: Dict = {
  code: 'en',
  slogan: 'Train your brain. Elevate your game.',
  common: {
    back: 'Back', close: 'Close', cancel: 'Cancel', save: 'Save', delete: 'Delete', edit: 'Edit', start: 'Start', done: 'Done', next: 'Next', all: 'All',
    level: 'Level', xp: 'XP', days: (n) => pl(n, 'day'), exercises: (n) => pl(n, 'exercise'), minutes: (n) => `${n} min`, seconds: (n) => `${n} s`, ms: (n) => `${n} ms`,
    attempts: (n) => pl(n, 'attempt'), rounds: (n) => pl(n, 'round'),
    duration: (s) => (s < 60 ? `${s} s` : s % 60 ? `${Math.floor(s / 60)} min ${s % 60} s` : `${s / 60} min`),
    time: (m) => (m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${Math.round(m % 60)} min`),
    loading: 'Loading', notFound: 'This page does not exist', toHome: 'Go home',
  },
  nav: { home: 'Home', training: 'Training', progress: 'Progress', profile: 'Profile' },
  levels: ['Beginner', 'Amateur', 'Advanced', 'Elite', 'Pro'],
  levelsNote: 'Level names describe task difficulty, not your status as a player.',
  modules: {
    scanning: { name: 'Scanning', short: 'Scan', desc: 'Lift your head and read information while the ball is moving.', kind: '4 exercises with a ball' },
    'dual-task': { name: 'Dual-Task', short: 'Dual-Task', desc: 'Think, count and memorise without losing control of the ball.', kind: '4 exercises with a ball' },
    'object-tracking': { name: 'Object Tracking', short: 'Tracking', desc: 'Follow several objects and notice what is at the edges.', kind: '3 exercises on screen' },
    reaction: { name: 'Reaction & Decision', short: 'Reaction', desc: 'React fast, choose right and know when to stop.', kind: '4 exercises, screen or ball' },
  },
  abilities: {
    scanning: 'Scanning', spatial: 'Spatial awareness', decision: 'Decision-making', reaction: 'Reaction speed', memory: 'Working memory', divided: 'Divided attention',
    peripheral: 'Peripheral attention', tracking: 'Object tracking', flexibility: 'Cognitive flexibility', inhibition: 'Inhibitory control', dual: 'Dual-task performance',
  },
  equipment: { phone: 'Phone', ball: 'Ball', cones: 'Cones, optional' },
  colors: { green: 'Green', red: 'Red', blue: 'Blue', yellow: 'Yellow', violet: 'Violet', orange: 'Orange' },
  shapes: { circle: 'circle', square: 'square', triangle: 'triangle', diamond: 'diamond', star: 'star', cross: 'cross' },
  tones: { low: 'Low sound', high: 'High sound', double: 'Double sound', rise: 'Rising sound' },
  dirs: ['forward', 'forward right', 'right', 'back right', 'back', 'back left', 'left', 'forward left'],
  actions: {
    dribble: 'Dribble', stop: 'Stop', feint: 'Feint', turn: 'Turn', switchFoot: 'Switch foot', accelerate: 'Sprint', changeDirection: 'Change direction', soleRoll: 'Sole roll',
    leftFoot: 'Left foot', rightFoot: 'Right foot', pass: 'Pass', touch: 'Touch',
  },
  go: 'Go', noGo: 'Hold',
  rules: {
    rules: 'Rules', newRule: 'New rule', goRule: 'Rule', ruleA: 'Rule A: no frame', ruleB: 'Rule B: with a frame',
    priorityColor: 'No frame: follow color', priorityShape: 'Frame: follow shape', prioritySound: 'Follow the sound', priorityScreen: 'Follow the screen',
  },
  speech: { recall: 'Time to answer', rest: 'Rest', plus: 'plus', minus: 'minus', times: 'times', divide: 'divided by', then: ', then ' },
  home: {
    hello: (name) => (name ? `Hi, ${name}` : 'Hi there'), streak: (n) => `Streak: ${pl(n, 'day')} in a row`,
    network: 'Each node is one exercise. It grows with your level.', networkA11y: (n) => `Exercises mastered: ${n} of 15`, ofXp: (a, b) => `${a} of ${b} XP`,
    daily: 'Daily training', startTraining: 'Start training', doneToday: 'Done for today. You can repeat it.', challenge: 'Daily challenge', challengeDone: 'Done',
    challengeText: { complete: (e) => `Complete “${e}”`, accuracy: (e, t) => `“${e}” with ${t}% accuracy or more`, program: 'Finish any training program', reactive: 'Finish a Reactive Football training' },
    recommended: 'Recommended exercise', recommendedNew: 'Not in your history yet', recommendedOld: 'You have not trained it for a while',
    recent: 'Latest results', recentEmpty: 'Results appear here after your first training.', bests: 'Personal records',
    welcomeTitle: 'What is your name?', welcomeText: 'It is only used to greet you. All data stays on this device.', welcomeSkip: 'Skip',
  },
  training: {
    title: 'Training', programs: 'Ready programs', mine: 'My programs', create: 'Create your own training', progress: 'Levels passed',
    running: 'Aerobic power', runningNote: 'Running: tests, timed intervals, a program between matches',
    strength: 'Strength and power', strengthNote: 'Gym, dumbbells or body weight: tests and an adaptive program',
    reactive: 'Reactive football', reactiveNote: 'Seven decision exercises, with the ball and on screen',
    intervals: 'My intervals', intervalsNote: 'Create any interval and start the timer',
    allPrograms: 'All programs', programCount: (n) => `All ${n}`, startProgram: 'Start program', restBetween: 'Rest between exercises', duplicate: 'Use as a base',
  },
  programs: {
    'quick-brain': 'A quick session with the phone only', 'daily-cognitive': 'A bit of everything for each day', 'football-intelligence': 'Scanning, decisions and play off the ball',
    'advanced-cognitive': 'Hard levels for trained players', 'scanning-focus': 'Four scanning exercises', 'reaction-focus': 'Speed and accuracy of reaction',
    'object-tracking-focus': 'Attention to several objects', 'ball-and-brain': 'Dual tasks with a ball', 'pre-match': 'Light activation before a game',
  },
  detail: {
    demo: 'Demo', practice: 'Practice', practiceNote: 'Practice does not affect your statistics.', about: 'Goal', trains: 'What it trains', need: 'Equipment',
    prepare: 'What to prepare', place: 'Where to put the phone', screen: 'What the screen shows', steps: 'What to do', record: 'How it is scored', mistakes: 'Mistakes to avoid',
    duration: 'Duration', attempts: 'Attempts', rounds: 'Rounds', rest: 'Rest', speed: 'Tempo', speeds: { 0.75: 'Slow', 1: 'Normal', 1.25: 'Fast' },
    mode: 'Mode', modes: { touch: 'On screen', ball: 'With a ball' }, hint: 'Show the action on screen', settings: 'Settings', full: 'Full instructions',
    colorActions: 'Actions for colors', commands: 'Technical commands', commandsNote: 'Choose at least two. If a level needs more, the app adds standard ones.', addCommand: 'Your command', add: 'Add',
    soundOff: 'This exercise needs sound. Turn it on in the profile.', best: 'Record', safety: 'Clear the space around you, fix the phone and never hold it while dribbling.',
    diagram: { behind: 'Phone behind you, you face away from it, ball in front of you', front: 'Phone in front of you 1–3 metres away, ball between you', cones: 'You in the centre, four cones around, phone ahead', hand: 'Phone in your hands, 30–40 cm from your eyes' },
    phone: 'Phone', you: 'You', ball: 'Ball', cone: 'Cone', metres: '2–3 metres', metresFront: '1–3 metres', cm: '30–40 cm',
  },
  stage: {
    work: 'Work with the ball', ready: 'Get ready', approach: 'Come up to the phone', pause: 'Pause', resume: 'Resume', restart: 'Restart', exit: 'Exit', exitNote: 'The result will not be saved.',
    paused: 'Paused', instructions: 'Instructions', rest: 'Rest', nextRound: (r, n) => `Next: round ${r} of ${n}`, skipRest: 'Continue now', gotIt: 'Got it, start',
    tapToListen: 'Tap a sound to hear it', memorise: 'Memorise', inOrder: 'Enter in order', reversed: 'Enter backwards', chooseCentre: 'Which digit was in the centre?', chooseEdges: (n) => (n === 1 ? 'Which symbol was at the edge?' : `Which ${n} symbols were at the edges?`),
    check: 'Check', erase: 'Erase', answer: 'Your answer', skipAnswer: 'I don’t know', right: 'Correct', wrong: 'Wrong', correctAnswer: 'Correct answer',
    reviewTitle: 'What did you miss?', reviewText: 'Tap the signals you did not notice or got wrong.', reviewScore: (a, b) => `${a} of ${b}`, reviewRight: 'done right', saveResult: 'Save result', noScore: 'No scoring', missedMark: 'missed',
    inverse: 'Opposite', tapAnywhere: 'Tap the screen', waitSignal: 'Wait for the signal', chooseBoth: 'Choose two actions',
    findTargets: (n) => `Mark ${pl(n, 'target')}`, follow: 'Follow them', memoriseTargets: 'Memorise the targets', result: (a, b) => `Found ${a} of ${b}`,
    findPlayers: (n) => `Mark ${pl(n, 'player')}`, memorisePlayers: 'Memorise the players', whoHasBall: 'Who has the ball?', whoIsFree: 'Which team-mate is free?', me: 'You',
    lookCentre: 'Look at the centre', counter: (a, b) => `${a} of ${b}`, interrupted: 'Paused because the app went to the background.',
  },
  demo: {
    title: 'Demo', end: 'That is the whole exercise. It is not added to your statistics.', again: 'Repeat', toExercise: 'To the exercise',
    coach: {
      blank: 'Imagine you are working with the ball and wait for a signal.', ready: 'A signal is coming. Look at the centre of the screen.', approach: 'Here you stop the ball and come up to the phone.',
      countdown: 'The countdown gives you time to take position.', rules: 'Remember the rule and press the button below.', newRule: 'The rule has changed. Act the new way from now on.', signal: 'Here is the signal. Do the action or say aloud what you see.',
      memorise: 'Memorise what is highlighted.', recall: 'Enter what you remember.', keypad: 'Enter the answer to the sum.', review: 'Mark missed signals, or save the result right away.', feedback: 'You see at once if the answer is correct.',
      targets: 'Tap the circle as soon as it turns blue.', go: 'Tap the screen only on an allowed signal.', choice: 'Press the action that matches the signal.', peripheral: 'Look at the centre and notice symbols with side vision.',
      track: 'Follow your targets although they all look the same.', select: 'Tap your targets and press “Check”.', reveal: 'Green rings show the correct answer.', rest: 'Rest between rounds.',
    },
  },
  results: {
    fullyCorrect: 'Fully correct', withErrors: 'With mistakes',
    accuracy: 'accuracy', unscored: 'Not scored', newBest: 'New personal record', measured: 'Measured by the app', self: 'Your own assessment', notMeasured: 'Not measured',
    notMeasuredText: 'The app cannot see your touch, technique or dribbling speed.', signals: 'Signals shown', tasks: 'Tasks', duration: 'Duration', correct: 'Correct', errors: 'Errors', missed: 'Missed',
    rtMedian: 'Median reaction', rtMean: 'Average reaction', rtBest: 'Fastest reaction', commissions: 'Extra reactions', omissions: 'Missed signals', falseTaps: 'False taps', speed: 'Object speed',
    comparison: 'Comparison', previous: (l) => `Against earlier results on level ${l}`, first: (l) => `First result on level ${l}`, same: 'no change',
    rtNote: 'Reaction time in a browser has an error of up to a few tens of milliseconds. Compare it only with your own results on this phone.',
    advice: { up: (l) => `Try level ${l}`, keep: (l) => `Stay on level ${l}`, faster: (l) => `Stay on level ${l}`, repeat: (l) => `Repeat level ${l}`, down: (l) => `Go to level ${l}` },
    adviceText: {
      up: 'Three rounds in a row at 90% or more.', keepTop: 'This is the top level and the result is excellent.', keep: (n) => `To move up you need ${pl(n, 'more round', 'more rounds')} in a row at 90%.`,
      faster: 'Great accuracy. Now try to react a little faster.', repeat: 'A few more repeats and the result will be steady.', down: 'An easier level helps to practise the right way.',
    },
    again: 'Again', finish: (xp) => `Done, +${xp} XP`, practiceDone: 'Practice finished', practiceNote: 'This result is not saved.', levelUp: 'New level', levelUpText: (l) => `You are now level ${l}`, unlocked: 'New achievement', challenge: (xp) => `Daily challenge done, +${xp} XP`,
    saveError: 'The result could not be saved. The device may be out of space.', retry: 'Try again',
  },
  program: {
    step: (a, b) => `Exercise ${a} of ${b}`, starts: (s) => `Starts in ${s} s`, startNow: 'Start now', wait: 'Wait', rest: 'Rest', next: 'Next', skip: 'Skip exercise', finished: 'Training finished',
    total: 'Total', exitTitle: 'End the training?', exitText: 'Finished exercises are already saved.', stay: 'Continue', leave: 'End', averageAccuracy: 'Average accuracy', nothing: 'No exercise was completed.', gone: 'This program was deleted.',
  },
  builder: {
    title: 'My training', name: 'Training name', empty: 'Add the first exercise to build a training.', add: 'Add exercise', choose: 'Choose an exercise', up: 'Move up', down: 'Move down', remove: 'Remove',
    about: (n, m) => `${n}, about ${m} min`, rest: (s) => `Rest ${s} s`, restBetween: 'Rest between exercises', saveStart: 'Save and start', deleteTitle: 'Delete the program?', deleteText: 'Training history stays.', settingsOf: 'Set up',
    leaveTitle: 'Leave without saving?', leaveText: 'Changes to this training will be lost.', leave: 'Leave',
  },
  progress: {
    title: 'Progress', range: { 7: '7 days', 30: '30 days', 90: '90 days' }, trainings: 'exercises done', time: 'total time', streak: 'longest streak',
    accuracy: 'Accuracy', reaction: 'Reaction time', minutes: 'Training time', noData: 'No data for this period yet.', needScore: 'A chart appears here after scored exercises.',
    profile: 'Cognitive profile', profileNote: 'These are game points for your exercises, not a scientific test or a measure of football intelligence.', byExercise: 'Progress by exercise', notTried: 'Not tried yet', reached: (l) => `Level ${l} passed`, inProgress: 'In progress',
    achievements: 'Achievements', history: 'History', bests: 'Records', more: 'Show more', emptyTitle: 'No statistics yet', emptyText: 'Finish one exercise and the first numbers appear here.', emptyAction: 'Choose an exercise', firstBest: 'Records appear after scored exercises.',
  },
  achievements: {
    'first-training': ['First Training', 'Finish one exercise'], 'perfect-round': ['Perfect Round', '100% accuracy measured by the app'], 'quick-thinker': ['Quick Thinker', 'Median reaction under 450 ms with 90% accuracy'],
    'focus-master': ['Focus Master', '20 minutes of exercises in one training'], 'scanning-master': ['Scanning Master', 'All scanning exercises on level 3+ with 90% accuracy'], 'level-five': ['Level Pro', 'Level 5 with 80% accuracy'],
    'all-exercises': ['Full Network', 'Try all 15 exercises'], 'streak-3': ['3-Day Streak', 'Train 3 days in a row'], 'streak-7': ['7-Day Streak', 'Train 7 days in a row'], 'streak-30': ['30-Day Streak', 'Train 30 days in a row'],
    'sessions-10': ['10 Trainings', 'Finish 10 trainings'], 'sessions-50': ['50 Trainings', 'Finish 50 trainings'], 'sessions-100': ['100 Trainings', 'Finish 100 trainings'],
    'rfi-first': ['First Reaction', 'Finish the first reactive training'], 'rfi-dynamic': ['Dynamic Thinker', 'Try 5 of 7 reactive exercises'], 'rfi-space': ['Space Explorer', '15 rounds of Dynamic Space'],
    'rfi-switcher': ['Decision Switcher', 'Decision Override on level 3+ with 85% accuracy'], 'rfi-focus': ['Focus Under Pressure', 'Priority Reaction on level 3+ with 90% accuracy'], 'rfi-rules': ['Rule Master', 'Rule Shift on level 4+ with 90% accuracy'],
    'rfi-chaos': ['Chaos Controller', '10 rounds of Chaos Football on level 3+'], 'rfi-consistency': ['Consistency Master', 'Reactive trainings in 4 different weeks'],
  },
  profile: {
    title: 'Profile', about: 'About you', name: 'Name', age: 'Age', position: 'Position', positions: { none: 'Not set', goalkeeper: 'Goalkeeper', defender: 'Defender', midfielder: 'Midfielder', forward: 'Forward' },
    skill: 'Training level', skills: { beginner: 'Beginner', amateur: 'Amateur', academy: 'Academy', pro: 'Professional' },
    app: 'App', language: 'Language', theme: 'Theme', themes: { light: 'Light', dark: 'Dark', system: 'System' }, sound: 'Sound', sounds: 'Sound signals', volume: 'Volume', speech: 'Spoken commands', speechNote: 'The app reads commands and sums aloud.', noVoice: 'This device has no voice for the chosen language, so commands are on screen only.', overMute: 'Play in silent mode', overMuteNote: 'Signals are heard even with the iPhone switch on silent. Music from other apps may stop.', test: 'Test the sound',
    sessionLength: 'Daily training length', data: 'Data', export: 'Export data', exportNote: 'A JSON file with all history and settings', import: 'Import data', importNote: 'Adds history from a file to what you have', reset: 'Reset statistics',
    resetTitle: 'Reset all statistics?', resetText: 'History, XP, records, achievements, running and strength tests and programs, finished intervals will be deleted for good. Your profile, programs and created intervals stay. You can export first.', resetConfirm: 'Delete statistics', resetDone: 'Statistics reset',
    importTitle: 'Import this file?', importText: (n, date) => `File from ${date}: ${pl(n, 'result')}. History will be added to yours; profile and settings will be replaced.`, importConfirm: 'Import', importDone: (n) => `Results imported: ${n}`,
    importErrors: { 'not-json': 'This is not a JSON file. Choose a file made by export.', 'wrong-file': 'This file is not from NeuroFootball.', 'newer-version': 'The file comes from a newer version. Update the app first.', damaged: 'The file is damaged, nothing was changed.' },
    exportDone: 'File saved', install: 'Install on your phone', actions: 'Commands and colors',
    disclaimer: 'NeuroFootball is a training game, not a medical or diagnostic tool. It does not guarantee better performance.', version: 'Version',
  },
  install: {
    title: 'Installation', installed: 'The app is already installed.', button: 'Install now', ios: 'iPhone and iPad', iosSteps: ['Open this page in Safari.', 'Tap Share: a square with an arrow pointing up.', 'Choose “Add to Home Screen”.', 'Tap “Add”.'],
    android: 'Android', androidSteps: ['Open this page in Chrome.', 'Tap the three-dot menu.', 'Choose “Install app” or “Add to Home screen”.', 'Confirm the installation.'],
    offline: 'After the first launch all exercises work without the internet.', dataNote: 'On iPhone the installed app has separate storage. If you already trained in the browser, move your data with export and import.',
  },
  update: { offline: 'Ready to work offline' },
  exercises,
};
