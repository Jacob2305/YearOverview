// Everything you might want to tweak for The Flooded Bathroom round lives here.
export const content = {
  title: 'The Flooded Bathroom',
  instructions: 'Tap the leaks to plug them before the water reaches the top! Big 💥 leaks need two taps.',

  cols: 3, // pipe grid size
  rows: 4,

  leakEmoji: '💦',
  bigLeakEmoji: '💥',
  bigLeakLabel: '×2',
  plugEmoji: '🔧',
  duckEmoji: '🦆',
  plugText: 'plugged!',
  floodText: 'FLOOD! −{n}', // {n} = floodPenalty
  meterLabel: 'water level',
  dangerLabel: '⚠ danger',
  doneText: 'Mopped up!',

  // ---- scoring ----
  // score = round(100 * pluggedPoints / targetPoints - floods * floodPenalty), clamped 0-100
  pointsPerLeak: 1,
  pointsPerBigLeak: 2,
  targetPoints: 110, // a good team gets close over ~2 minutes
  floodPenalty: 10,

  // ---- leaks (seeded, same for every team) ----
  firstLeakAt: 0.8, // seconds
  startSpawnEverySec: 1.5, // gap between new leaks at the start
  minSpawnEverySec: 0.6, // fastest gap later on
  spawnSpeedUpPerSecond: 0.008, // gap shrinks by this every second
  startBigChance: 0.1, // chance a leak is a big two-tap one, at the start
  maxBigChance: 0.35, // ...growing to this
  bigChanceUpPerSecond: 0.002,

  // ---- water (level is 0..1 of the wall height) ----
  startLevel: 0.1,
  risePerLeakPerSec: 0.012, // each open small leak raises the water this much per second
  bigLeakRiseFactor: 1.6, // big leaks raise it faster
  drainPerSec: 0.03, // water drains this fast while no leaks are open
  dangerLevel: 0.8, // where the danger line is drawn
  levelAfterFlood: 0.5, // water resets here after a flood
};

export type FloodedBathroomContent = typeof content;
