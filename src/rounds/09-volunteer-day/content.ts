// Everything you might want to tweak for the Volunteer Day round lives here.
export const content = {
  title: 'Volunteer Day: Plant Trees!',
  instructions: 'Tap empty plots to plant trees, then tap trees to water them. Keep as many alive as you can!',

  // Field size. 3 x 4 = 12 plots fits nicely on a phone.
  columns: 3,
  rows: 4,

  // Planting: one new sapling every this many seconds (first one is ready at the start).
  plantCooldownSec: 3.5,

  // How thirsty each tree is. Every plot gets one of these (seeded, same for every team).
  // `secondsToEmpty` = how long a full tree lasts with no water at the start of the round.
  thirstLevels: [
    { icon: '💧', label: 'Slow', secondsToEmpty: 16 },
    { icon: '💧💧', label: 'Medium', secondsToEmpty: 11 },
    { icon: '💧💧💧', label: 'Thirsty', secondsToEmpty: 7.5 },
  ],

  // Difficulty ramp: drain speed multiplier grows by this much per second of play...
  drainRampPerSec: 0.005,
  // ...but never goes above this multiplier.
  maxDrainMultiplier: 1.7,

  // Growth (only while the tree has water). Seconds of healthy time to reach each stage.
  stages: [
    { emoji: '🌱', label: 'Sapling', growSec: 0 },
    { emoji: '🌿', label: 'Young tree', growSec: 12 },
    { emoji: '🌳', label: 'Big tree', growSec: 30 },
  ],

  // Below this much water (0..1) the tree shows a "thirsty!" warning.
  lowWater: 0.3,

  // Wilted trees (water hit 0): tap this many times to bring them back.
  reviveTaps: 3,
  reviveWater: 0.6, // water level (0..1) after reviving
  wiltedEmoji: '🥀',

  // Scoring: healthy trees count, big trees (last stage) count extra.
  pointsPerHealthy: 1,
  pointsPerBigTree: 2, // a healthy big tree gives this instead of pointsPerHealthy
  targetPoints: 20, // this many points = score 100
  scoreRule: 'Healthy tree = 1 pt, big tree 🌳 = 2 pts. 20 pts = 100.',

  // On-screen text
  healthyText: 'healthy',
  plantHereText: 'Tap to plant',
  seedReadyText: '🌱 Seed ready!',
  seedWaitText: '🌱 Next seed in', // followed by "3s"
  reviveText: 'Tap', // shown on wilted trees as "Tap 2x"
  thirstyText: 'Thirsty!',
  doneText: "Time's up!",
};

export type VolunteerDayContent = typeof content;
