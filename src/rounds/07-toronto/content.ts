// Everything you might want to tweak for the Toronto round lives here:
// words, turn length, scoring, tilt numbers and every bit of on-screen text.

export const content = {
  title: 'Toronto: Hebrews Word Hints',
  instructions: 'One phone on your forehead, screen facing your team. Your team gives spoken hints (no acting!). Everyone gets one turn. Playing on a call? Tap NOT IN PERSON MODE.',

  // ---------------------------------------------------------------- timing
  turnSeconds: 60,     // one guesser's turn
  getReadySeconds: 12, // between turns: recap + "Emily is guessing!" + 3, 2, 1
  countdownSeconds: 3, // the last seconds of get-ready show 3, 2, 1
  endSeconds: 10,      // after the last turn: final recap and the end card
  warnSeconds: 5,      // the timer flashes for the last 5 seconds
  graceMs: 1000,       // after time runs out, 1 extra second to mark the last word GOT IT
  flashMs: 450,        // the green / orange flash after a mark

  // ---------------------------------------------------------------- score
  // Every word GOT IT = 1 point. Score 0-100 = average points per turn / target.
  targetPerTurn: 10, // 10 per turn = 100 (capped). Raise it if talking is fast.

  // ---------------------------------------------------------------- tilt (bonus)
  // accelerationIncludingGravity.z in m/s². Upright on a forehead z is near 0;
  // screen to the floor or ceiling pushes it to about ±9.8.
  tilt: {
    enabled: true,      // false = buttons only, never ask for motion
    triggerZ: 7,        // |z| above this ...
    triggerMs: 120,     // ... for this long = a tilt
    resetZ: 3.5,        // must come back under this before the next tilt
    cooldownMs: 700,    // ignore everything this long after a tilt
    ignoreStartMs: 1000, // ignore the first second of each turn
    smoothing: 0.35,    // 0-1, lower = smoother (less jumpy, a bit slower)
    calibrateMs: 5000,  // "Tilt down once to test": wait this long, then buttons only
    autoRotate: true,   // turn the word 90° if the phone is sideways but the page did not rotate
  },
  vibrate: true, // short buzz on GOT IT / PASS where the phone supports it

  // ---------------------------------------------------------------- words
  // Turn a whole category on or off with `enabled`. One to three words each.
  // If a middle schooler who joined last month couldn't guess it from hints, leave it out.
  categories: [
    { id: 'things', enabled: true, emoji: '📦', label: 'Things', words: [
      'Angel', 'Baby', 'Milk', 'Bread', 'Sword', 'Anchor', 'Crown', 'Throne', 'Rain', 'Thorns', 'Lamp', 'Table',
      'Curtain', 'Tent', 'Goat', 'Bull', 'Sheep', 'Lion', 'Fire', 'Mountain', 'Trumpet', 'Stars', 'Sand', 'Boat',
      'Bones', 'Tears', 'Footstool', 'Gate', 'City', 'Cloud', 'Storm', 'Earthquake', 'Cave', 'Desert', 'Prison',
      'Wedding', 'Money', 'Fruit', 'Scroll', 'Water', 'Oil', 'Blood', 'Cross', 'Altar', 'House', 'Robe',
    ] },
    { id: 'people', enabled: true, emoji: '🧑', label: 'People', words: [
      'Jesus', 'Moses', 'Abraham', 'Sarah', 'Noah', 'Jacob', 'Esau', 'Isaac', 'Joseph', 'Joshua', 'Samuel', 'David',
      'Samson', 'Gideon', 'Rahab', 'Aaron', 'Timothy', 'Cain', 'Abel', 'Pharaoh', 'Shepherd', 'King', 'Judge',
      'Builder', 'Spies', 'Stranger', 'The devil',
    ] },
    { id: 'ideas', enabled: true, emoji: '💡', label: 'Ideas', words: [
      'Faith', 'Hope', 'Love', 'Promise', 'Rest', 'Prayer', 'Obey', 'Forgive', 'Grace', 'Mercy', 'Sin', 'Heaven',
      'Worship', 'Patience', 'Temptation', 'Kingdom', 'Sacrifice', 'Blessing',
    ] },
    { id: 'phrases', enabled: true, emoji: '💬', label: 'Short phrases', words: [
      'High Priest', 'Apostle', "Noah's ark", 'Red Sea', 'Walls of Jericho', 'Promised Land', 'Ten Commandments',
      'Ark of the Covenant', 'Word of God', 'Solid food', 'Running a race', 'Weak knees', 'Drifting away',
      'Two-edged sword', 'Never leave you', 'Drawing near', 'Brotherly love',
    ] },
    { id: 'trip', enabled: true, emoji: '🍁', label: 'Toronto trip', words: [
      'CN Tower', 'Maple syrup', 'Poutine', 'Moose', 'Beaver', 'Raccoon', 'Hockey', 'Passport', 'Border', 'Bus ride',
      'Bathroom stop', 'Hotel', 'Curfew', 'Hiking', 'Riddles', 'Group photo', 'Getting lost', 'Suitcase', 'Snacks',
      'Roommate',
    ] },
  ],

  // Optional verse reference shown in the recap, by word, e.g. Anchor: 'Hebrews 6:19'.
  // Only add references you have checked yourself.
  refs: {} as Record<string, string>,

  // Warn in development if the words could run out (words per turn × turns of the largest team).
  minWordsPerTurn: 20,

  // ---------------------------------------------------------------- text
  text: {
    brand: 'Toronto 🍁',
    turn: 'Turn',
    pts: 'pts',
    isGuessing: 'is guessing!',
    youGuess: "You're guessing!",
    nextUp: 'Next up:',
    youJudge: "You're the judge: tap GOT IT or PASS.",
    judgeFor: 'Judge:',
    imReady: "I'm ready",
    forehead: 'Put it on your forehead, screen facing your team',
    tiltTest: 'Tilt down once to test',
    tiltWorks: '✓ Tilt works: down = got it, up = pass',
    tiltOff: 'Tilt is off. Your team marks the words.',
    tiltNoteTeam: '📵 No tilt on this phone: use the buttons',
    tiltNoteJudge: "📵 Tilt is off on the guesser's phone: use the buttons",
    skipMyTurn: 'Skip my turn',
    skipTurnOf: 'Skip turn for',
    notHere: "isn't here?",
    go: 'GO!',
    gotIt: 'GOT IT',
    pass: 'PASS',
    undo: '↶ Undo',
    gotSymbol: '✓',
    passSymbol: '↷',
    timeUpSymbol: '⏱',
    timeUp: "Time's up!",
    lastChance: 'Got it? Tap now!',
    giveHints: 'Give hints! No saying the word, spelling, rhymes or other languages.',
    guesser: 'Guessing:',
    judge: 'Judge:',
    judgeWord: 'judge',
    you: 'you',
    noJudge: 'No judge: tap the halves of the phone',
    recapTitle: 'Last turn',
    got: 'got',
    passed: 'passed',
    unmarked: 'time ran out',
    outOfWords: 'Out of words!',
    endTitle: 'Great hints, everyone!',
    endTeam: 'Team points',
    endAvg: 'per turn',
    endCard: 'Consider Jesus, the Apostle and High Priest',
    endRef: 'Hebrews 3:1',
    bestTurn: '🏆 Best turn:',
    mostPassed: '😅 Most passed word:',
    mostPasses: '🙈 Most passes:',
    noScores: 'No scores yet.',
    // NOT IN PERSON MODE (playing over a call): the word is hidden on the guesser's
    // own phone, everyone else sees it, and the judge marks GOT IT / PASS.
    remoteButton: '📞 NOT IN PERSON MODE',
    remoteHelp: 'Playing over a call? This hides the word on the guesser\'s phone.',
    remoteOn: '📞 NOT IN PERSON MODE is on',
    remoteOnHelp: 'The guesser can\'t see the word. Everyone else can.',
    remoteOff: 'Switch back to in person',
    remoteGuess: 'Your team can see the word. Listen to their hints and say your guess!',
    remoteReady: 'Stay on the call: your team will give you hints.',
    remoteNoJudge: 'Nobody else is online to judge yet.',
    perTurn: 'per turn',
    turns: 'turns',
  },
};

export type TorontoContent = typeof content;
export type CategoryId = string;
