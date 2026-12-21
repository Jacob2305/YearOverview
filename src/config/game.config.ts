// Round order, on/off switches, timings, letters and the final word.
// Rounds play in the order listed here. A round that is disabled
// (or not in rounds/registry.ts) is simply skipped.

export interface RoundSlot {
  id: string;              // must match a round id in rounds/registry.ts
  enabled: boolean;
  letter: string | null;   // null = bonus round (points only)
  stop: string;            // label on the road trip map
  playMs?: number;         // overrides defaults.playMs
}

export const gameConfig = {
  title: 'CBM Youth 2026: Year in Review',

  defaults: {
    introMs: 30_000,   // huddle up
    playMs: 135_000,   // the minigame
    resultsMs: 30_000, // answer + scoreboard
  },

  rounds: [
    { id: 'tang-yuan',         enabled: true, letter: 'N',  stop: 'Tang Yuan Night', playMs: 120_000 },
    { id: 'ywc',               enabled: true, letter: 'E',  stop: 'YWC' },
    { id: 'fnbs-dash',         enabled: true, letter: null, stop: 'Friday Night Bible Study', playMs: 120_000 },
    { id: 'baby-photos',       enabled: true, letter: null, stop: 'Baby Photos', playMs: 120_000 },
    { id: 'senior-sendoff',    enabled: true, letter: 'R',  stop: 'Senior Sendoff', playMs: 150_000 },
    { id: 'flooded-bathroom',  enabled: true, letter: null, stop: 'The Flooded Bathroom', playMs: 120_000 },
    { id: 'toronto',           enabled: true, letter: 'B',  stop: 'Toronto Trip', playMs: 150_000 },
    { id: 'beach-day',         enabled: true, letter: 'E',  stop: 'Beach Day' },
    { id: 'volunteer-day',     enabled: true, letter: 'Z',  stop: 'Volunteer Day' },
    { id: 'hike',              enabled: true, letter: 'E',  stop: 'The Hike', playMs: 150_000 },
    { id: 'escape-room',       enabled: true, letter: 'E',  stop: 'Escape Room', playMs: 150_000 },
    { id: 'new-faces',         enabled: true, letter: null, stop: 'New Faces', playMs: 120_000 },
  ] satisfies RoundSlot[] as RoundSlot[],

  final: {
    word: 'EBENEZER',
    verse: 'Thus far the LORD has helped us',
    reference: '1 Samuel 7:12',
    solveMs: 180_000,
    // A fun title for every team, by final rank (last one repeats if needed).
    titles: [
      'Champions of the 2026 Road Trip 🏆',
      'Unstoppable Navigators 🧭',
      'Snack Stop Legends 🍡',
      'Scenic Route Specialists 🌄',
      'Most Likely to Miss the Bus (But Still Made It) 🚌',
      'Faithful Travelers 🙏',
    ],
  },

  // After time runs out, wait this long for phones to report partial scores
  // before showing results.
  submitGraceMs: 2500,

  // /dev/simulate multiplies every timer by this
  devTimerFactor: 0.15,
};
