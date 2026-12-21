// Everything you might want to tweak for the Tang Yuan round lives here.
export const content = {
  title: 'Catch the Tang Yuan!',
  instructions: 'Drag the bowl to catch the sweet rice balls. Dodge the silly stuff!',

  // Good things to catch. Drawn as round CSS balls (color is just decoration;
  // each also has a face so it looks different from the wrong items).
  goodItems: [
    { label: 'Tang yuan', color: '#fffaf2' },
    { label: 'Pink tang yuan', color: '#ffc9d9' },
  ],

  // Silly wrong items (emoji). Catching one = penalty + bowl shake.
  wrongItems: [
    { emoji: '🧦', label: 'Sock' },
    { emoji: '🥾', label: 'Boot' },
    { emoji: '🧽', label: 'Sponge' },
    { emoji: '📎', label: 'Paper clip' },
    { emoji: '🪥', label: 'Toothbrush' },
    { emoji: '🧲', label: 'Magnet' },
  ],

  bowlLabel: 'Bowl', // text printed on the bowl
  pointsPerCatch: 1,
  penaltyPerWrong: 2, // points lost per wrong item (score never goes below 0)
  targetCatches: 20, // this many clean catches = score 100

  wrongChance: 0.3, // 0..1, share of falling items that are wrong
  startFallSpeed: 0.35, // screen heights per second at the start
  speedUpPerSecond: 0.02, // added to fall speed every second
  maxFallSpeed: 1.2, // fall speed never goes above this
  spawnEverySec: 0.8, // time between new items at the start
  minSpawnEverySec: 0.4, // fastest spawning allowed later on
  spawnSpeedUpPerSecond: 0.01, // spawn gap shrinks by this each second

  bowlWidth: 0.3, // fraction of screen width
  itemSize: 0.14, // fraction of screen width

  plusText: '+1 yum!',
  oopsText: 'Oops!',
  doneText: 'Done!',
};

export type TangYuanContent = typeof content;
