// Everything you might want to tweak for the Senior Sendoff round lives here.
// Every phone of a team plays at once and sees the same progress.
//
// Part 1: name the four seniors who came to Secret Angel (the event at Ezra & Helen's).
// Part 2: spell words with their first initials.
// Part 3: name the two seniors who couldn't come.
// Part 4: the maze. One player at a time leads a senior to their college, then the next player takes the next senior.

export const content = {
  title: 'Senior Sendoff',
  instructions: 'Name the seniors, spell words with their initials, then take turns leading each senior through a dark maze to their college!',

  // ---- Part 1 ----
  part1: {
    title: 'Part 1 of 4',
    question: "Which four seniors attended Secret Angel at Ezra & Helen's home?",
    // `accept` = what players may type (case, spaces and punctuation are ignored).
    answers: [
      { id: 'mahlah', name: 'Mahlah', accept: ['mahlah'] },
      { id: 'elijah', name: 'Elijah', accept: ['elijah'] },
      { id: 'aidan', name: 'Aidan', accept: ['aidan'] },
      { id: 'timothy', name: 'Timothy', accept: ['timothy', 'tim'] },
    ],
  },

  // ---- Part 2 ----
  part2: {
    title: 'Part 2 of 4',
    question: 'Spell 5 words by rearranging their first initials',
    tiles: ['M', 'E', 'A', 'T'], // shuffled on screen
    words: ['TEAM', 'MEAT', 'META', 'TAME', 'MATE'],
  },

  // ---- Part 3 ----
  part3: {
    title: 'Part 3 of 4',
    question: "But we don't want to forget our other two seniors who weren't able to attend. Who are they?",
    answers: [
      { id: 'jin', name: 'Jin', accept: ['jin'] },
      { id: 'cissy', name: 'Cissy', accept: ['cissy'] },
    ],
  },

  // Typing: names at least this long may have one letter wrong (e.g. "Mahla").
  // Shorter names (Tim, Jin) must be exact.
  typoMinLength: 5,

  // Each part 1-3: after this long a "Show answers & move on" button appears
  // (answers shown that way score nothing). The team never moves on by itself
  // and no countdown is shown. Measured from the start of that part.
  revealAfterMs: [35_000, 35_000, 25_000], // part 1, part 2, part 3
  partDoneShowMs: 2500, // the "Part done!" banner at the start of the next part

  // ---- Part 4: the maze ----
  maze: {
    title: 'Part 4 of 4',
    question: 'Lead each senior to their college!',
    // In this order. One player steers a senior all the way to their college,
    // then the next player (in a fixed order, offline players skipped) takes the next one. Labels are text (not colour only).
    seniors: [
      { name: 'Mahlah', college: 'Vassar College' },
      { name: 'Tim', college: 'Queens College' },
      { name: 'Elijah', college: 'Rutgers' },
      { name: 'Cissy', college: 'Cooper Union' },
      { name: 'Jin', college: 'Stony Brook' },
      { name: 'Aidan', college: 'Buffalo University' },
    ],
    cols: 15, // maze size in cells (made from the round seed: same maze for every team)
    rows: 19,
    loopChance: 0.12, // 0 = one single path between any two cells; higher = more shortcuts
    cellPx: 56, // size of a cell on screen
    seeCells: 2.2, // fog of war: how many cells around the senior you can see
    slideMs: 110, // swipe: ms per cell while the senior slides down a corridor
    slideRoundCorners: false, // swipe: true = keep sliding round corners too (stop only at junctions, dead ends, colleges)
    arrowRepeatMs: 200, // arrows: holding a button repeats one cell every this many ms (5 cells/s)
    controlsKey: 'senior-sendoff:controls', // localStorage: 'swipe' (default) or 'arrows', per phone
    celebrateMs: 3000, // "Mahlah made it to Vassar College!" line
    // Arrow helper: if a senior is not at college this long after their walk
    // started (play clock, same on every phone), a big arrow next to the senior
    // points toward their college, for the steerer AND the spectators. It starts
    // again from 0 for the next senior ("Pass to next" does not reset it).
    hintAfterMs: 40_000,
    // false = the arrow points straight at the college (like a compass, walls and all);
    // true = it points the way to walk (the first step of the shortest path: a big help).
    hintFollowsPath: false,
  },

  // ---- Scoring (adds up to 100) ----
  // Parts 1-3: share of answers the team typed itself (shown answers score 0).
  // Maze: share of seniors delivered. No points for time (the round has no timer).
  points: { part1: 16, part2: 15, part3: 9, maze: 60 },

  text: {
    brand: '🎓 Senior Sendoff',
    placeholder: 'Type a name…',
    enter: 'Enter',
    notOne: 'is not one of them. Try again!', // shown after the typed name
    alreadyFound: 'Already found!',
    wasThere: 'was at Secret Angel! We need the two who weren\'t.', // part 3, typed a part-1 name
    empty: 'Type a name first.',
    foundBy: 'by',
    revealButton: 'Show answers & move on',
    partDone: 'Part done! ✓',
    answersWere: 'Answers:',
    clear: 'Clear',
    tapTiles: 'Tap the letters to build a word. Tap a placed letter to take it back.',
    notAWord: 'is not one of our words. Try again!',
    wordsFound: 'Words found',
    lead: 'Lead',
    to: 'to',
    steering: 'Steering:',
    you: 'You!',
    yourTurn: 'Your turn!',
    swipeHint: 'Swipe to walk — they keep going until a corner. Tap to stop.',
    arrowHint: 'Tap an arrow to walk one step.',
    useArrows: '⬆️ Use arrows',
    useSwipe: '👆 Use swipe',
    arrowUp: 'Up', arrowDown: 'Down', arrowLeft: 'Left', arrowRight: 'Right',
    spectating: '👀 Spectating:', // "👀 Spectating: Amy is steering Mahlah"
    isSteering: 'is steering',
    spectatingTag: '👀 Spectating', // label on the maze view when it is not your turn
    shout: 'Shout directions!',
    upNext: 'Up next:',
    passOn: '⏭ Pass to next',
    goal: 'GOAL',
    start: 'Start',
    hint: '🧭 This way to {college}!', // the arrow helper's line ({name} works too)
    madeIt: '{name} made it to {college}! 🎓',
    allDone: 'Every senior made it! 🎉',
    mazeOver: 'End of the maze! 🎓', // when the leader skipped a senior
    skipSenior: '⏭ Skip senior', // the leader's button at the top during the maze
    timeUp: "Time's up!",
    waiting: 'Great job! Waiting for the results…',
  },

  // ---- Results screen (host and phones) ----
  resultTitle: 'Senior Sendoff 🎓',
  wordsLabel: 'Words:',
  collegesLabel: 'Colleges:',
};

export type SeniorSendoffContent = typeof content;
export type Answer = { id: string; name: string; accept: string[] };
