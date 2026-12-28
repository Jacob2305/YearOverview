// Everything you might want to tweak for the YWC round lives here:
// section 1 (the conference theme) and section 2 ("4 on a Couch").

export type Team = 'r' | 'b';

// Owner's list of names for "4 on a Couch" (first names only; initials only
// when two people share a first name). Nothing else about anyone is stored.
// TODO(owner): real initials for the two Isaacs.
const namePool = [
  'Abraham', 'Andrew', 'Cory', 'Daniel', 'Sarah L', 'Hailin', 'Isaac A', 'Jacob', 'Jay', 'John', 'Jonathan',
  'Sarah P', 'Joseph', 'Joshua', 'Kelly', 'Laura', 'Isaac B', 'Mahlah', 'Paula', 'Isabella', 'Phillip', 'Josh',
  'Rebecca', 'Tim', 'Caleb', 'Raymond', 'Tiffany',
];

export const content = {
  title: 'YWC 2026!',
  instructions: 'Name the conference theme, then play 4 on a Couch on your own phone: get your team’s colour onto the couch by calling secret names!',

  // ---------------------------------------------------------------- section 1: the theme
  theme: {
    question: 'What was the theme of the conference?',
    tagline: 'Who do you say that I am?',
    // Typed answers that count (case, punctuation and extra spaces are ignored).
    accepted: ['who do you say that i am', 'who do you say i am', 'who do you say that i am matthew 16 15'],
    maxTypos: 3, // letters that may be wrong/missing/extra and still count
    hintAfterMs: 20_000, // the Hint button appears after this long (play clock)...
    hintAfterWrong: 3, // ...or after this many wrong guesses
    hint: 'Hint: it is a question Jesus asked his disciples (Matthew 16:15). It starts with "Who do you…"',
    showAnswerAfterMs: 45_000, // the "Show answer" button appears after this long
    // The picture on the answer screen. Put the file in public/private-photos/ (git-ignored).
    memePhoto: '/private-photos/who.png',
    memeText: 'Who do you say that I am?',
  },

  // ---------------------------------------------------------------- section 2: 4 on a Couch
  couch: {
    namePool,
    people: 10, // people in the circle (even: half red, half blue); seats = people + 1 empty
    couchSize: 4, // seats on the couch (the goal: all of them your team)
    // The circle, in seat order: the first 4 are the couch (left to right), then the
    // empty seat, then the chairs going round. It is the SAME every game (every team,
    // room and replay), so people can learn who holds which name.
    // secretName = the name this person answers to at the start. Every secretName must be
    // one of the names in the circle, each used once, and nobody holds their own name.
    // Remove the circle to get a random one per team instead.
    circle: [
      { name: 'Jacob', team: 'r', secretName: 'Daniel' },
      { name: 'Tim', team: 'b', secretName: 'Joshua' },
      { name: 'Kelly', team: 'r', secretName: 'Jacob' },
      { name: 'Daniel', team: 'b', secretName: 'Andrew' },
      { name: 'Mahlah', team: 'r', secretName: 'Caleb' },
      { name: 'Caleb', team: 'b', secretName: 'Tim' },
      { name: 'Rebecca', team: 'r', secretName: 'Laura' },
      { name: 'Joshua', team: 'b', secretName: 'Kelly' },
      { name: 'Laura', team: 'r', secretName: 'Rebecca' },
      { name: 'Andrew', team: 'b', secretName: 'Mahlah' },
    ] as { name: string; team: Team; secretName: string }[],
    // Secret names are NEVER shown up front: players find them out by calling and remember them.
    moveRevealMs: 1_800, // after a call, the mover's token shows the called name this long
    giveUpAfterTurns: 25, // after this many turns an "I'm stuck" button lets a player finish
  },

  // ---------------------------------------------------------------- scoring (per player, 0-100)
  // Team score = average of its players' scores.
  scoring: {
    themePoints: 30, // section 1 answered on your own
    themeWithHintPoints: 25, // answered after opening the hint
    themeShownPoints: 10, // used "Show answer"
    couchPoints: 70, // section 2 won in the fewest possible turns (+ freeTurns)
    freeTurns: 6, // turns over the minimum that cost nothing (names start hidden, so some guessing is expected)
    pointsPerExtraTurn: 3, // after that, each extra turn costs this much...
    couchFloorPoints: 30, // ...but a win always gets at least this
    unfinishedPerCouchSeat: 5, // not won: this much per couch seat your team holds
  },

  teams: {
    r: { label: 'Red', letter: 'R', symbol: '▲', color: '#e8505b', light: '#ffd3d6' },
    b: { label: 'Blue', letter: 'B', symbol: '●', color: '#3b7dd8', light: '#cfe1ff' },
  } as Record<Team, { label: string; letter: string; symbol: string; color: string; light: string }>,

  // ---------------------------------------------------------------- text
  text: {
    section1: 'Part 1 of 2',
    section2: 'Part 2 of 2',
    placeholder: 'Type the theme…',
    submit: 'Check',
    wrong: 'Not quite, try again!',
    empty: 'Type an answer first.',
    hintButton: '💡 Hint',
    showAnswerButton: '👀 Show answer',
    correct: '🎉 That’s it!',
    shownTitle: 'The theme was…',
    memeTodo: 'TODO: add who.png',
    continue: 'Continue to 4 on a Couch ➜',

    couchTitle: '🛋️ 4 on a Couch',
    // Short and simple: shown above the colour pick.
    rules: [
      '📣 Call someone to the 🪑 empty seat.',
      '🛋️ Get your team’s colour to be the 4 on the couch!',
      '🤫 But the names are swapped… find out who is who, and remember it!',
    ],
    pickTeam: 'Pick your team’s colour:',
    leaderPicks: (leader: string) => `👑 ${leader} picks your team’s colour`,
    leaderPicksYou: '👑 You’re the leader: pick for the whole team!',
    pickedColour: 'Your team plays',
    sameNames: 'Everyone on your team has the same secret names: help each other!',
    startCouch: 'Start ➜',
    calledName: (name: string, mover: string) => `“${name}!” → ${mover} moves`,
    calls: 'calls…',
    callPrompt: 'Pick a secret name to call:',
    selfCall: 'That is the caller’s own name: pick someone else!',
    moving: 'Moving…',
    stuckButton: '🏳 I’m stuck: finish',
    turns: 'Turns',
    couchLabel: 'COUCH',
    emptySeat: 'empty',
    youWin: '🎉 The couch is yours!',
    gaveUp: '🏳 Finished',
    minTurns: 'Fewest possible',
    waiting: 'Waiting for teammates',
    spectating: '👀 Still playing:',
    spectateLine: (turns: number) => `${turns} turns`,
    everyoneDone: 'Everyone is done!',
    timeUp: '⏰ Time’s up!',
    statusTheme: 'part 1',
    statusTeam: 'picking a team',
    statusCouch: 'on the couch',
    statusDone: 'done',
    yourScore: 'Your score',
    noScores: 'No scores yet.',
    fewestTurns: '🛋️ Fewest turns',
  },
};

export type YwcContent = typeof content;
