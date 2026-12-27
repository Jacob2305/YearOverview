// The month-by-month trail that phones (the "main menu") and the host
// screen show. One stop per round (in game.config.ts order), January to
// December. Which stops are side stops is set in game.config.ts (`side: true`).

export const trackConfig = {
  // The first marker on the trail, before round 1.
  start: { month: 'Jan', label: 'Start of 2026' },
  // The last marker, after the last round.
  finish: { month: '🏁', label: 'Year Overview' },

  // Short month shown on each round's stop, by round id.
  // The colour of each stop comes from its month (SEASON in screens/Track.tsx).
  // Owner's timeline (2026-12-26).
  months: {
    'tang-yuan': 'Feb',
    'new-faces': 'Feb',
    'ywc': 'Apr',            // April 3-5
    'baby-photos': 'May',
    'babies': 'May',         // between May and June
    'senior-sendoff': 'Jul',
    'toronto': 'Aug',
    'newcomers': 'Aug',
    'beach-day': 'Aug',
    'volunteer-day': 'Sep',
    'new-goer': 'Sep',
    'hike': 'Oct',
    'av-setup': 'Nov',
    'bible-krillion': 'Nov',
    'secret-angel': 'Dec',
  } as Record<string, string>,

  // Short line in the stop's pop-up on the phone trail, by round id.
  // These only describe the game; add your own memories if you like.
  // '' = no description.
  blurbs: {
    'tang-yuan': 'Cook tang yuan together in one shared kitchen.',
    'ywc': '',
    'baby-photos': 'Side stop: match the baby photos to who they grew up to be.',
    'senior-sendoff': 'Send off the seniors and lead each one to their college.',
    'toronto': 'Fun times on the bus, hotels, site, and hike!',
    'beach-day': 'Pack the cooler so every square is filled.',
    'volunteer-day': 'Welcome. To Mad Fun Farm. Woo.',
    'hike': 'Get to the summit! But trees hate you. :)',
    'av-setup': 'Get the Lord\'s Table meeting ready again :)',
    'bible-krillion': 'Bible Krillion is back!',
    'new-faces': 'Side stop: who joined YG in February?',
    'babies': 'Side stop: name the two babies who joined us this year.',
    'newcomers': 'Side stop: look up the verses and name 4 more newcomers.',
    'secret-angel': 'No time to actually make a game lol',
    'new-goer': 'Someone thought it was a good idea to leave CBM! :(',
  } as Record<string, string>,

  // Words on the phones.
  text: {
    readyButton: "✋ I'm ready!",
    readyWaiting: 'Waiting for',
    readyDownloading: '⏳ Loading the round…',
    leaderGoButton: '▶ Start!',                 // leader, in the instructions, once everyone is ready
    leaderGoWaiting: 'Waiting for',             // + names + "to be ready" (on the leader's button)
    waitingLeaderGo: 'Everyone ready? Waiting for 👑', // + leader name + "to start"
    backToMapButton: '🗺️ Back to the map',      // leader, after the results
    waitingLeaderMap: 'Waiting for 👑',          // + leader name + "to go back to the map"
    lobby: 'Find your teammates! The trip starts soon.',
    youAreHere: '📍 You are here',
    startStop: '▶ Start',                       // + the stop name, leader only
    waitingLeader: 'Waiting for 👑',            // + leader name + "to start the next stop"
    lockedFirst: 'Locked: finish',              // + current stop name + "first"
    openNext: '📍 Next stop:',                  // bottom button on the trail, + stop name
    pausedAll: '⏸ The host paused the game. Look at the big screen!',
    teamDone: '🎉 Your team finished the whole year!',
    replayButton: '🔁 Play again:',             // + stop name, leader only, on a done stop
    replayNote: 'Your team keeps its better score.',
    replayWaiting: 'Want to play this again? Ask 👑', // + leader name + replayWaitingEnd
    replayWaitingEnd: 'to start it.',
    replayKept: '⭐ Counts for this stop:',      // + the better score, on the results after a replay
    waitingOthers: 'Waiting for the other teams…',
  },
};
