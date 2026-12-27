// Everything you might want to tweak for the New Faces side stop lives here.
// Part 1: a question with a typed answer (and a picture hint).
// Part 2: bowling where every pin is the Tung Tung picture, cut out at runtime.
// The picture lives in the git-ignored public/private-photos/ folder.
export const content = {
  title: 'A Newcomer!',
  instructions: '', // no description (owner's choice)

  photo: '/private-photos/tung-tung.jpeg',

  // ---------------- Part 1: the question ----------------
  question: 'Which newcomer joined YG this February?',
  // Accepted answers (case, spaces and punctuation don't matter).
  answers: ['Daniel', 'Daniel W'],
  // Small typos allowed (letters wrong, missing, extra or swapped).
  maxTypos: 1,
  // After this many wrong guesses a "Tell me!" button appears.
  giveUpAfterWrong: 4,

  // ---------------- Part 2: bowling ----------------
  maxFrames: 3, // frames (up to 2 balls each) a player may try; the best counts
  ballsPerFrame: 2,
  playSpeed: 0.7, // bowling shown in slight slow motion (1 = real time); does not change results

  // ---------------- score per player (team score = average) ----------------
  points: {
    // The question gives no points (so the hint is free: look at the photo!).
    // All the points come from bowling.
    answer: 0, // right answer, no hint
    answerWithHint: 0, // right answer after looking at the hint
    answerGivenUp: 0, // tapped "Tell me!"
    strike: 100,
    spare: 85,
    openPerPin: 8, // otherwise: per pin of the best frame (9 pins = 72, still under a spare)
  },

  // The pin picture: an outline of the character (log + head + face + arms +
  // legs, no bat, no background, no caption) in the original picture's pixels.
  // Tune it in the Lab (/dev/round/new-faces): it draws this outline over the picture.
  pinCut: {
    imageSize: 2048, // the picture is 2048 × 2048
    outline: [
      [954, 159], [1007, 111], [1272, 106], [1325, 159], // rounded top of the log
      [1330, 816], [1344, 848], [1338, 1155], [1309, 1246], [1240, 1240], // right arm + hand
      [1267, 1293], [1261, 1781], [1166, 1781], [1166, 1325], // right leg
      [1129, 1325], [1124, 1781], [1012, 1781], [1007, 1299], // left leg (cut above the caption)
      [996, 1230], [938, 1198], [943, 869], [981, 837], // left arm + hand (the bat starts below it)
      [975, 784], [922, 742], [885, 594], [880, 498], [848, 445], [837, 339], [880, 254], [954, 212], // face + hair
    ] as [number, number][],
    // Size of the cut-out picture on the lane, in screen px when it stands near the pins.
    pinHeightPx: 62,
  },

  // The lane, in inches (a real lane is 41.5 wide; pins 12 apart). Ball starts at y = 0.
  lane: {
    laneHalf: 21, // half the lane width; the ball past this falls into the gutter
    wallHalf: 30, // outer walls (pins bounce off them)
    headY: 170, // distance from the ball's start to the head pin
    pinSpacing: 12,
    ballRadius: 4.3,
    pinRadius: 3.2, // a real pin is about 2.4: bigger = easier
    ballMass: 5,
    pinMass: 1,
    bounce: 0.85, // 0..1, how springy hits are
    pinFriction: 260, // how fast sliding pins slow down (in/s²)
    knockSpeed: 10, // a pin hit harder than this falls over
    minSpeed: 170, // ball speed (in/s) for a short pull
    maxSpeed: 330, // and for a full pull
    maxAngle: 0.1, // most the ball can head sideways (radians)
    aimScale: 0.25, // how much the drag angle turns into ball angle (lower = easier)
    curve: 3.0, // easy mode: the ball slowly curves toward the pins (0 = off)
    curveDamping: 1.2, // easy mode: sideways drift fades
    pocketX: 2.5, // first ball curves toward here (just right of the head pin)
  },

  // ---------------- on-screen text ----------------
  text: {
    answerPlaceholder: 'Type a name',
    submit: 'Go',
    wrong: 'Not quite, try again!',
    empty: 'Type a name first',
    hint: '💡 Hint',
    hintCost: '(costs {n} points)',
    hintTitle: 'Hint',
    hintMissing: '📷 TODO: tung-tung.jpeg',
    close: 'Close',
    giveUp: 'Tell me!',
    welcome: 'Welcome, Daniel! 🎉',
    toBowling: 'Continue to bowling 🎳',
    bowlingTitle: 'Tung Tung Bowling',
    bowlingGoal: 'Get a spare or a strike!',
    pullHelp: 'Pull the ball back and let go (or swipe up)',
    frame: 'Frame',
    ball: 'Ball',
    strike: 'STRIKE! TUNG TUNG TUNG!',
    spare: 'SPARE! Nice!',
    pinsDown: '{n} down',
    gutter: 'Gutter ball!',
    open: '{n} pins this frame',
    nextBall: 'Next ball',
    nextFrame: 'Try another frame',
    finish: 'Finish',
    best: 'Best',
    doneTitle: 'All done! 🎉',
    waiting: 'Waiting for teammates ({done}/{total} done)',
    everyoneDone: 'Everyone is done!',
    timeUp: "Time's up!",
    practice: 'Bowl for fun 🎳',
    practiceNote: 'Practice: does not change your score',
    stopPractice: 'Stop',
    yourScore: 'Your points',
    pts: 'pts',
    team: 'Team',
    noScores: 'No scores yet.',
    statusQuestion: '❓ question',
    statusBowling: '🎳 bowling',
    statusDone: '✅ done',
    awardStrike: '🎳 Strike!',
    awardSpare: '✨ Spare',
  },
};

export type NewFacesContent = typeof content;
export type LaneSettings = NewFacesContent['lane'];
