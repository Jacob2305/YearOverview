// Everything you might want to tweak for the Hike round lives here.
export const content = {
  title: 'The GPS Is Out!',
  instructions: 'Your hiker can only see a tiny circle of light. Teammates have the map: listen to them and find the ⛺!',

  // Mazes played in order. Bigger = harder. Each maze is worth an equal share of the score.
  mazes: [
    { cols: 5, rows: 7 },
    { cols: 6, rows: 8 },
    { cols: 7, rows: 10 },
  ],

  // Landmarks scattered in each maze so teammates can say "turn left at the mushroom".
  landmarkEmojis: ['🌲', '🪨', '🌼', '🍄', '🦌'],
  landmarkNames: ['tree', 'rock', 'flower', 'mushroom', 'deer'], // same order as the emojis
  landmarksPerMaze: 6,

  hikerEmoji: '🧍',
  startEmoji: '🚩',
  goalEmoji: '⛺',

  // How far the hiker can see, in cells (radius of the light circle).
  lightRadiusCells: 1.7,
  darkness: 0.97, // 0..1, how dark the unlit part is (1 = pitch black)

  // Holding a D-pad button repeats moves.
  repeatDelayMs: 300, // wait before the first repeat
  repeatEveryMs: 150, // then one move this often
  swipeMinPx: 24, // finger travel needed for a swipe to count

  // Holder screen text
  mazeLabel: 'Maze', // "Maze 2 / 3"
  clearedText: '⛺ Made it!',
  nextMazeText: 'Tell your team: Maze', // + number
  bumpText: 'Bonk!',
  doneText: 'Done!',

  // Teammate screen text
  teammateHeadline: '🗺️ You have the map! Talk your hiker to the ⛺',
  teammateHint: 'Your hiker only sees a tiny circle. Ask which maze they are on and what landmarks they see!',

  // Host results screen
  resultLine: '🥾 The hiker walked in the dark while teammates read the map.',
};

export type HikeContent = typeof content;
