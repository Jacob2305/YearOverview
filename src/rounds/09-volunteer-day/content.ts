// Volunteer Day: the needy garden. Everything you might want to tune lives here.
// Times are in milliseconds (1000 = 1 second).

export const content = {
  title: 'Volunteer Day: The Needy Garden',
  instructions: 'Your whole team shares one garden. Plant trees, give them what they ask for, then tap the fruit!',

  // ---- The garden -----------------------------------------------------------
  columns: 5,
  rows: 5,

  // ---- Timing ---------------------------------------------------------------
  // The round has no timer in the game config (timer: false): first a
  // one-tree practice on each phone, as long as you like. When every
  // connected teammate taps "I'm ready", the garden opens after a short
  // countdown and runs on its own 3-minute clock. If nobody ever gets ready,
  // it opens by itself just before the round's hidden safety cap.
  gardenMs: 180_000, // 3 minutes of gardening (only squeezed if the round is very short, e.g. dev timer speeds;
  // then everything below that is about the garden's phases is squeezed too)
  startCountdownMs: 3000, // "Garden opens in 3, 2, 1" once everyone is ready
  spareMs: 5000, // the garden ends this long before the round's hidden cap at the latest
  practiceGrowMs: 1200, // in the practice, the tree grows this long between steps
  calmMs: 30_000, // first 30 s: only water and flies, more time to answer
  rushMs: 60_000, // last 60 s: RUSH HOUR

  growMs: 30_000, // healthy growing time from seed to fruit (pauses while waiting)
  rushGrowSpeed: 1.6, // in rush hour trees grow (and so ask) this much faster
  firstRequestMs: 800, // the seed asks for its first water after this much growing
  // Time to answer a request, set by the phase when it appears.
  responseMs: { calm: 9000, normal: 7000, rush: 7000 },
  warnMs: 2000, // last part of a request: shake and red flash
  lagGraceMs: 400, // a tap made in time still counts if it arrives this late
  stumpMs: 2000, // a dead tree stays as a stump this long
  wrongToolMs: 500, // wrong tool: you cannot act for this long
  duplicateMs: 900, // a tap this soon after someone else met the same need is not "wrong"
  fruitBatchMs: 200, // quick fruit taps are sent together every this often

  // ---- Requests -------------------------------------------------------------
  requestsPerTree: 5, // before the team-size multiplier
  // Request mix for each growth stage: chance weights. Calm phase only
  // allows water and flies (others are left out of the draw).
  requestMix: {
    seed: { water: 1, fly: 0, swarm: 0 },
    sprout: { water: 6, fly: 4, swarm: 0 },
    young: { water: 4, fly: 3, swarm: 3 },
    big: { water: 3, fly: 3, swarm: 4 },
  },
  // Growth (0..1) where each stage starts. 1 = fruiting.
  stageAt: { sprout: 0.12, young: 0.4, big: 0.7 },
  swatsNeeded: 1, // taps to swat the big fly (2 = two taps, by one person or two)

  // ---- Weeds ----------------------------------------------------------------
  // Weeds pop up beside a tree on their own clock (also while it waits for a
  // request). They stop growth, and kill the tree if left this long.
  weedKillMs: 10_000,
  weedGapMs: 16_000, // average time between weed patches on one tree
  // (no weeds in the calm phase; fruiting trees never get weeds)

  // ---- Team size ------------------------------------------------------------
  // Bigger teams get more requests per tree and more weeds, so everyone stays
  // busy. Team sizes outside 1..6 use the nearest entry.
  playerMultiplier: { 1: 0.8, 2: 0.9, 3: 1, 4: 1.1, 5: 1.2, 6: 1.3 } as Record<number, number>,

  // ---- Points ---------------------------------------------------------------
  fruitPerTree: 10, // 1 point each
  finishBonus: 3, // fully picking a tree
  allDoneBonus: 25, // every plot is a finished tree
  secondsPerBonusPoint: 2, // ...plus 1 point per this many seconds left
  // Points for a score of 100, by team size (1 = solo in /dev). Tune after playtesting!
  // Raised about 10% (was 60/80/100/120/135/150) when fertilizer went away and
  // trees got 2 s more to answer, which means fewer lost trees.
  targets: { 1: 65, 2: 90, 3: 110, 4: 130, 5: 150, 6: 165 } as Record<number, number>,

  // ---- Teammate colours (with a symbol, never colour alone) -----------------
  playerColors: ['#e8505b', '#3a86ff', '#f2a900', '#8e44ad', '#16a085', '#e67e22'],
  playerSymbols: ['●', '▲', '■', '◆', '★', '♥'],

  // ---- Text -------------------------------------------------------------------
  text: {
    tools: { seed: 'Seed', water: 'Water', swat: 'Swat', spray: 'Spray', glove: 'Glove' },
    // The one-tree practice (one line per step, keep them short).
    practice: {
      title: 'Practice tree',
      plant: 'Pick 🌰 Seed, then tap the soil.',
      grow: 'Growing…',
      water: 'Thirsty! Pick Water, tap the tree.',
      fly: 'A fly! Pick Swat, tap the tree.',
      swarm: 'Bugs! Pick Spray, tap the tree. It also clears bugs on the trees next to it.',
      weed: 'Weeds! Pick Glove, tap the tree.',
      fruit: 'Fruit! Tap it with any tool: 1 point each.', // followed by "(3/10)"
      done: 'Tree done: +3 bonus! In the real garden each ask has a ring timer (7 s, weeds 10 s). Miss it and the tree dies.',
      wrong: 'Not that tool! Look at what the tree asks for.',
      lifespan: ['Seed', 'Sprout', 'Young', 'Big', 'Fruit', 'Done'], // the tree's life, shown on top
      skip: 'Skip practice',
      again: '↻ Practice again',
      ready: "I'm ready!",
    },
    waitTeam: 'Waiting for your team…', // followed by "(2 of 4 ready)"
    readyOf: 'of', // "2 of 4 ready"
    readyWord: 'ready',
    opensIn: 'Garden opens in', // followed by "3"
    youAreReady: "✅ You're ready!",
    calm: 'Calm',
    busy: 'Busy',
    rush: 'RUSH HOUR!',
    pts: 'pts',
    growing: 'growing',
    lost: 'lost',
    trees: 'trees',
    timeUp: "Time's up!",
    allDone: 'Whole garden finished!',
    waiting: 'Getting the garden ready…',
    tooLate: 'Too late!',
    gotIt: 'Got it!',
    noScores: 'no scores yet.',
    awards: {
      plant: '🌱 Top planter',
      water: '💧 Most watering',
      swat: '🪰 Top swatter',
      spray: '🧴 Bug sprayer',
      weed: '🧤 Weed puller',
      fruit: '🍎 Fruit picker',
      fast: '⚡ Fastest hands',
    },
  },
};

export type VolunteerDayContent = typeof content;
