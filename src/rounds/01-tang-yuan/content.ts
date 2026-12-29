// Tang Yuan Kitchen: everything you might want to tune lives here.
// Times are in milliseconds (1000 = 1 second).
//
// How to cook:
//   1. Take dough and KNEAD it at a kneading board.
//   2. Red bean only: take raw red beans and MASH them on a cutting board.
//   3. Put the filling on the kneaded dough: SESAME or mashed RED BEAN, or both.
//   4. Put it in a COOKER. It cooks by itself.
//   5. Hold an empty PLATE and tap the cooker to take it out, then SERVE it.
//   6. The plate comes back DIRTY: put it in the SINK and wash it. Clean
//      plates go back on the plate stack by themselves.
// Rules: taking anything out of storage (crates, plate stack) needs EMPTY
// hands. Raw beans go onto nothing. Plain dough (no filling) can be cooked,
// but nobody orders it: trash it. Food left too long in a cooker burns and is
// thrown away by itself (the cooker can be used again). There are only a few plates, so keep
// washing (plates can't be thrown away).

export const content = {
  title: 'Tang Yuan Kitchen',
  instructions: 'Cook tang yuan together! Knead the dough, add sesame or mashed beans, cook it, serve it on a plate, wash the dirty plates.',

  // ---- The kitchen map ----------------------------------------------------
  // One letter per tile, spaces between them are ignored. Every row must be
  // the same length. The whole map must fit on a phone, so keep it small.
  //   D dough crate     B red bean crate   S sesame crate   L plate stack
  //   K kneading board  M cutting board    P cooker         O serving window
  //   R dirty plates come back here        W sink (wash dirty plates)
  //   C counter         X trash            . floor
  // (D, B, S, L and R are storage: you need empty hands to take from them.)
  map: [
    'C D B S M C C C',
    'K . . . . . . P',
    'K . . C C . . P',
    'M . . C C . . P',
    'C . . . . . . L',
    'C . . . . . . O',
    'C X C C C W R C',
  ],
  // Where players start (column, row), counted from 0 at the top left.
  // Must be floor tiles. Player 7 starts where player 1 did, and so on.
  spawns: [[2, 1], [5, 1], [2, 4], [5, 4], [1, 3], [6, 4]] as [number, number][],
  // A floor spot for things a disconnected player was holding when no
  // counter was free. Anyone can grab from it.
  overflowSpot: [5, 3] as [number, number],

  // ---- Timing -------------------------------------------------------------
  // The round starts with a one-screen picture how-to and a practice kitchen
  // on each phone. The real kitchen opens when the whole team is ready (after
  // a short countdown). With timer: false in game.config.ts (now) there is no
  // time limit before that; with a timer it also opens when tutorialMs runs out
  // (then playMs must be tutorialMs + kitchenMs, 75 s + 3 min = 255 s).
  tutorialMs: 75_000,
  startCountdownMs: 3000, // "Kitchen opens in 3, 2, 1" once everyone is ready
  kitchenMs: 180_000, // 3 minutes of cooking
  kneadMs: 2500, // kneading dough at a kneading board
  mashMs: 2500, // mashing red beans at a cutting board
  washMs: 2500, // washing one dirty plate at the sink

  // ---- Plates -------------------------------------------------------------
  plates: 4, // clean plates on the stack at the start (the only plates there are)
  dirtyReturnMs: 5000, // a served plate comes back dirty (on R) this long after serving
  cookMs: 10_000, // in the cooker, with a progress ring
  readyMs: 12_000, // floating and ready to take out
  warnMs: 4000, // the last part of "ready": flashing warning

  // ---- Orders -------------------------------------------------------------
  // A new order comes often, so there is always something to prep. Each
  // order's time limit depends on how hard it is: one filling = less time,
  // both fillings = more time.
  orders: {
    gapStartMs: 13_000, // a new order every 13 s at the start...
    gapEndMs: 9000, // ...speeding up to every 9 s at the end
    // Red bean needs mashing too, so it gets more time than sesame.
    lifeMs: { sesame: 50_000, bean: 60_000, double: 80_000 } as Record<'bean' | 'sesame' | 'double', number>,
    maxOpen: 4, // never more than this many open at once
    singlesFirst: 2, // the first orders use a single filling
    doubleChance: 0.35, // after that: share of orders that need both fillings
    planLength: 80, // how many orders are planned (more than enough)
    warnMs: 12_000, // ticket flashes when this little time is left
  },

  // ---- Points and stars ---------------------------------------------------
  points: { sesame: 20, bean: 25, double: 40 },
  tipMax: 10, // extra points for a fast delivery (full tip if served instantly)
  expiryPenalty: 5, // points lost when an order runs out (score never below 0)
  // Star targets [1 star, 2 stars, 3 stars] by team size. 1 = solo (/dev).
  // 1 star is the minimum: "Auntie approves". About 17 orders come in 3 min;
  // a dish is worth 20-40 + up to 10 tip. 1 star ≈ 2 dishes for a team of 4.
  // Perfect Lab bots (with washing, 3 min) score ~440 as a team of 3-6
  // (14 served, the order supply is the cap) and ~140 alone; targets ≈
  // 11% / 24% / 37% of the team score, like the old 5-minute targets.
  starTargets: {
    1: [35, 70, 110],
    2: [40, 80, 125],
    3: [45, 95, 145],
    4: [50, 105, 165],
    5: [55, 115, 180],
    6: [60, 125, 195],
  } as Record<number, [number, number, number]>,

  // ---- Practice kitchen (each phone alone, not shared, no score) ----------
  practice: {
    // Laid out in cooking order, clockwise: dough, kneading board, red bean,
    // cutting board, sesame, cooker, plates, the serving window, dirty plates
    // and the sink (bottom), trash on the left.
    map: [
      'C D K B M C',
      'X . . . . S',
      'C . . . . P',
      'C W R O L C',
    ],
    spawns: [[2, 2]] as [number, number][],
    overflowSpot: [2, 1] as [number, number],
    recipe: 'double' as 'bean' | 'sesame' | 'double', // the one practice order (double = sesame AND mashed red bean)
    cookMs: 4000, // quicker than the real thing
    readyMs: 3_600_000, // practice food never burns
    dirtyReturnMs: 1500, // the served plate comes back dirty quickly
    orderLifeMs: 99_000, // the practice order waits patiently (a new one comes if it runs out)
  },

  // ---- Controls -----------------------------------------------------------
  moveSpeed: 3.2, // tiles per second
  leftHandedDefault: false, // true = joystick box on the right, buttons on the left
  joystickRadius: 46, // px
  playerColors: ['#e8505b', '#2f80ed', '#f2a900', '#27ae60', '#9b51e0', '#ff7f2a'],
  playerIcons: ['●', '▲', '■', '★', '◆', '♥'], // so colour is never the only clue

  // ---- Words on screen ----------------------------------------------------
  text: {
    names: {
      rawDough: 'dough', kneadedDough: 'kneaded dough', rawBeans: 'raw beans', beans: 'red bean', sesame: 'sesame',
      food: 'tang yuan', plate: 'plate', dish: 'tang yuan', plain: 'plain one', dirtyPlate: 'dirty plate',
    },
    recipes: { bean: 'Red bean', sesame: 'Sesame', double: 'Both' },
    verbs: {
      take: 'Take {what}', put: 'Put down', putBack: 'Put back', add: 'Add {what}', cook: 'Cook it',
      takeOut: 'Take out', serve: 'Serve', trash: 'Trash', none: 'Grab',
    },
    work: { knead: 'Knead', mash: 'Mash', wash: 'Wash', none: 'Work' },
    workIcons: { knead: '🔨', mash: '🥄', wash: '🧽', none: '🔨' },
    hints: {
      handsFull: 'Hands full! Put that down first.',
      tileFull: 'Something is already there',
      nothingHere: 'Nothing to grab',
      kneadFirst: 'Knead the dough first',
      mashFirst: 'Mash the beans on the mashing table first',
      duplicate: 'It already has that',
      cantCombine: "Those don't go together",
      notFood: 'Only kneaded dough can cook',
      potBusy: 'Cooker is busy',
      potEmpty: 'The cooker is empty',
      notReady: 'Still cooking…',
      needPlate: 'Hold an empty plate to take it out',
      cookFirst: 'Cook it first',
      plainServe: 'No filling! Nobody ordered that.',
      notOrdered: 'Nobody ordered that',
      serveHere: 'Bring a plate of tang yuan here',
      nothingToWork: 'Nothing to knead or mash here',
      cantPutHere: 'Put it on a counter',
      notYet: 'Not yet!',
      timeUp: "Time's up!",
      tooSlow: 'Someone beat you to it',
      noPlates: 'No clean plates! Wash the dirty ones',
      washFirst: 'Wash it at the sink first',
      noDirty: 'No dirty plates here yet',
      keepPlate: "Don't throw plates away!",
      sinkOnly: 'Only dirty plates go in the sink',
    },
    starsApprove: 'Auntie approves',
    starsDisappointed: 'Auntie is disappointed',
    timeUp: "Time's up!",
    burnt: '💨 Burnt!', // floats up from the cooker
    moveZone: 'Move here', // label on the joystick's box
    swapSides: 'Swap sides',
    served: 'served',
    missed: 'missed',
    pts: 'pts',
    sec: 's',
  },

  // The one-screen picture how-to and the practice kitchen. A few words each.
  howTo: {
    title: 'How to play',
    // One short line under each picture row, in this order (the pictures are in Tutorial.tsx).
    steps: [
      'Knead the dough',
      'Mash the red beans',
      'Add sesame, beans or both',
      'Cook it',
      'Grab a plate and serve!',
      'Wash the dirty plates',
      'Keep serving orders!',
    ],
    controls: { move: 'Joystick, bottom left', grab: 'Grab', work: 'Knead/Mash/Wash' },
    practice: 'Try it! ›',
    skip: 'Skip practice',
    opensIn: 'Kitchen opens in',
    noLimit: 'No rush: the kitchen opens when your whole team is ready.', // untimed round: instead of the clock
    opensWhenReady: 'The kitchen opens when everyone is ready.',
    practiceTitle: 'Practice: {recipe} tang yuan',
    practiceNames: { sesame: 'sesame', bean: 'red bean', double: 'sesame + red bean' },
    practiceSteps: {
      dough: 'Use the joystick to walk to the dough crate, then tap ✋',
      pickUp: 'Pick it up again',
      toBoard: 'Put the dough on the kneading board',
      knead: 'Tap 🔨 Knead and stay until it is done',
      putDown: 'Hands full! Put the dough down on a counter first',
      sesame: 'Leave the dough there. Hands empty: take sesame from its crate',
      addSesame: 'Tap the kneaded dough to put the sesame on it',
      beans: 'Now red bean too! Leave the dough there and take raw red beans',
      pickUpBeans: 'Pick up the beans',
      toCutting: 'Put the beans on the mashing table',
      mash: 'Tap 🥄 Mash and stay until it is done',
      takeMashed: 'Take the mashed red bean',
      addBean: 'Tap the kneaded dough to put the red bean on it',
      takeFood: 'Take the filled dough',
      cook: 'Put it in the cooker',
      plate: 'Hands empty: grab a plate from the plate stack',
      wait: 'Hold the plate and wait for the ✓',
      takeOut: 'Tap the cooker with your plate to take it out',
      serve: 'Serve it at the window (Auntie)',
      trash: 'Wrong one? Throw it in the trash',
      plateBack: 'Put the plate back on the stack',
      waitDirty: 'Your plate comes back dirty in a moment…',
      takeDirty: 'Hands empty: take the dirty plate',
      toSink: 'Put it in the sink',
      wash: 'Tap 🧽 Wash and stay until it is clean',
    },
    stepLabels: ['Knead', 'Fill', 'Cook', 'Serve', 'Wash'],
    done: 'Nice! You are ready to cook.',
    waiting: 'Waiting for your team…',
    teamReady: '{n} of {total} ready',
    startingIn: 'Starting in',
  },

  // Auntie at the serving window (an original character). Short lines only.
  auntie: {
    name: 'Auntie',
    fast: ['Wah, so fast!', 'Just like mine!', 'Good job!'],
    ok: ['Okay, not bad.', 'Who made this one?', 'Eat, eat!'],
    slow: ['Too slow!', 'Finally!', 'I almost left!'],
    missed: ['Aiya, my order!', 'Never mind then.', 'I am going home!'],
    wrong: ['I did not order that!', 'Not mine!'],
    burnt: ['Aiya, burnt! I threw it away.', 'Too long! That one is trash.'],
  },
};

export type TangYuanContent = typeof content;
