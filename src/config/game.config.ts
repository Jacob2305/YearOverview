// Round order, on/off switches, timings and the trail stops.
// Rounds play in the order listed here. A round that is disabled
// (or not in rounds/registry.ts) is simply skipped.

export interface RoundSlot {
  id: string;              // must match a round id in rounds/registry.ts
  enabled: boolean;
  stop: string;            // label on the trail (phones) and the track (host)
  side?: boolean;          // true = drawn as a side stop off the main road (still required, same order)
  playMs?: number;         // overrides defaults.playMs
  timer?: false;           // false = no timer: no countdown, the round ends when the team is done
                           // (only a hidden safety cap of defaults.untimedCapMs; the host can still End now)
}

export const gameConfig = {
  title: 'CBM Youth 2026: Year in Review',

  defaults: {
    playMs: 135_000,   // the minigame
    untimedCapMs: 20 * 60_000, // hidden safety cap for rounds with `timer: false`
    // No intro or results timers: each team taps "I'm ready" after the
    // instructions and "Continue" after its results (docs/self-paced-plan.md).
  },

  // Only Tang Yuan, Volunteer Day and Bible Krillion have a timer. Every
  // other round has `timer: false`: no countdown, it ends when the team is
  // done (owner's decision 2026-12-26). Toronto still has its 60 s heads-up
  // turns (one per player of the largest team).
  rounds: [
    { id: 'tang-yuan',         enabled: true, stop: 'Tang Yuan Night', timer: false }, // picture how-to + practice with no time limit; the 3 min kitchen opens when the whole team is ready
    { id: 'new-faces',         enabled: true, stop: 'A Newcomer!', side: true, timer: false }, // Feb newcomer (Daniel) + Tung Tung bowling; ends when the whole team is done
    { id: 'ywc',               enabled: true, stop: 'YWC 2026!', timer: false }, // theme question + 4 on a Couch, everyone at their own pace; ends when the whole team is done
    { id: 'babies',            enabled: true, stop: 'Baby Blessings', side: true, timer: false }, // side stop: name the 2 babies (shared), then everyone taps Clear stage; usually under 1 min
    { id: 'senior-sendoff',    enabled: true, stop: 'Senior Sendoff', timer: false }, // 3 question parts + the maze (5 seniors, players take turns steering)
    { id: 'toronto',           enabled: true, stop: 'Toronto Trip', timer: false }, // one 60 s heads-up turn per player; ends after the last turn
    { id: 'newcomers',         enabled: true, stop: '5 More Newcomers!', side: true, timer: false }, // 5 cards, look up 4 verses; ends when the whole team clears the stage
    { id: 'beach-day',         enabled: true, stop: 'Beach Day', timer: false }, // a fixed set of coolers to pack
    { id: 'volunteer-day',     enabled: true, stop: 'Volunteer Day', timer: false }, // one-tree practice with no time limit; the 3 min garden opens when the whole team is ready
    { id: 'new-goer',          enabled: true, stop: '"N̶e̶w̶c̶o̶m̶e̶r̶" - New Goer!', side: true, timer: false }, // Sept side stop: who left CBM (Phillip), do you miss him? No points, each at their own pace
    { id: 'hike',              enabled: true, stop: 'The Hike', timer: false }, // ends when the whole team is done
    { id: 'av-setup',          enabled: true, stop: 'Doing AV', timer: false }, // ends when every requirement is done
    { id: 'bible-krillion',    enabled: true, stop: 'Friendsgiving', playMs: 420_000 }, // safety cap only (7 min): 30 s per question, everyone at their own pace; the round ends when the whole team is done (passed 200 pts or out of tries), usually in 4-6 min
    { id: 'secret-angel',      enabled: true, stop: 'Secret Angel', side: true, timer: false }, // last side stop: name the host (shared), glasses moment, everyone taps Complete overview; usually under 1 min
    // Off for now (not in the owner's order of play); set enabled: true to bring back.
    { id: 'baby-photos',       enabled: false, stop: 'Baby Photos', side: true, playMs: 120_000 }, // timed (not changed for the no-timer rule yet)
  ] satisfies RoundSlot[] as RoundSlot[],

  // A fun title for every team at the end, by final rank (last one repeats if needed).
  titles: [
    'Champions of the 2026 Road Trip 🏆',
    'Unstoppable Navigators 🧭',
    'Snack Stop Legends 🍡',
    'Scenic Route Specialists 🌄',
    'Most Likely to Miss the Bus (But Still Made It) 🚌',
    'Faithful Travelers 🙏',
  ],

  // Words on the phones and the host screen for rounds where every player
  // plays on their own phone at once (`everyonePlays` in the round's index.ts).
  everyonePlaysText: {
    phoneIntro: 'Everyone plays on their own phone this round!',
    phoneIntroSub: 'Stay with your team (or on the call) and keep your phone awake.',
    hostIntro: 'Everyone plays on their own phone this round!',
    finishBanner: "✅ That's right!", // shown for 1.5 s when your game is over, before "You're done"
  },

  // After time runs out, wait this long for phones to report partial scores
  // before showing results.
  submitGraceMs: 2500,

  // /dev/simulate multiplies every timer by this
  devTimerFactor: 0.15,
};
