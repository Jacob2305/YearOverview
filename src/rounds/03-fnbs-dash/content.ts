// Everything you might want to tweak for the FNBS Dash round lives here.
export const content = {
  title: 'FNBS Dash',
  instructions: 'Tap left/right (or swipe) to switch lanes. Dodge everything and get to Friday Night Bible Study by 7:30!',

  // Things in the way. Running into one costs story-clock minutes.
  obstacles: [
    { emoji: '📚', label: 'Homework', tag: '' },
    { emoji: '🚗', label: 'Traffic', tag: '' },
    { emoji: '🚇', label: 'Subway', tag: 'DELAYED' },
  ],
  // Helpful pickups. effect 'time' = rewinds the clock, 'boost' = run faster for a bit.
  pickups: [
    { emoji: '⏩', label: 'Green light', tag: 'GREEN', effect: 'time' as const },
    { emoji: '🛴', label: 'Scooter', tag: 'ZOOM', effect: 'boost' as const },
  ],

  runnerEmoji: '🏃',
  finishEmoji: '📖⛪',
  finishLabel: 'FNBS',

  // ---- story clock (NOT the real round timer) ----
  startHour: 7, // clock starts at 7:00 PM
  startMinute: 0,
  runMinutes: 26, // story minutes a perfect, hit-free run takes
  hitPenaltyMin: 2, // clock jumps forward this much per hit
  greenLightBonusMin: 1, // a green light pickup takes this much off the clock

  // ---- running (real seconds / meters) ----
  totalDistance: 1000, // meters to FNBS; good player arrives in ~60-80 real seconds
  startSpeed: 12, // meters per second at the start
  maxSpeed: 18, // speed at the end (ramps up with distance)
  stumbleSec: 0.7, // how long a hit slows you down
  stumbleSpeedFactor: 0.25, // speed multiplier while stumbling
  boostSec: 2.5, // scooter boost length
  boostSpeedFactor: 1.5, // speed multiplier while boosted
  viewAheadMeters: 55, // how far ahead you can see

  // ---- obstacle pattern (seeded, same for every team) ----
  firstObstacleAt: 40, // meters
  startGap: 20, // meters between obstacle rows at the start
  minGap: 12, // meters between rows near the end
  startDoubleChance: 0.15, // chance a row blocks two lanes, at the start
  endDoubleChance: 0.45, // ...and near the end
  pickupChance: 0.14, // chance a row also has a pickup in a free lane

  // ---- scoring (minutes after the start time) ----
  perfectBy: 30, // arrive by 7:30 -> perfectScore
  perfectScore: 100,
  okBy: 45, // arrive at 7:45 -> okScore (linear in between)
  okScore: 60,
  lateBy: 60, // arrive at 8:00 or later -> lateScore
  lateScore: 40,
  partialMax: 40, // time ran out before arriving: partialMax x progress

  hitText: '+{n} min 😵', // {n} = hitPenaltyMin
  greenText: '-{n} min!', // {n} = greenLightBonusMin
  boostText: 'ZOOM!',
  doneText: 'Made it to FNBS! 🙌',
  timeUpText: "Time's up!",
  leftHint: '◀ tap',
  rightHint: 'tap ▶',
};

export type FnbsDashContent = typeof content;
