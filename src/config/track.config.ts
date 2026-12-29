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
    'newcomers': 'Side stop: look up the verses and name 5 more newcomers.',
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
    // Lobby: players pick their own team (the host can still move people)
    pickTitle: '👥 Pick your team!',
    pickYoureOn: "You're on",
    pickNone: 'Join a team below, or make a new one.',
    pickNoTeams: 'No teams yet. Make the first one!',
    pickHostNote: 'The host can still move people around. The trip starts soon!',
    pickYou: 'you',
    pickEmpty: 'Nobody yet',
    pickHere: 'Your team',
    pickJoin: 'Join',                            // + team name
    pickCreate: '➕ Make a new team',
    pickAlone: "You're the only one on your team. Get friends to join you!",
    pickFailed: "That didn't go through. Try again!",
    youAreHere: '📍 You are here',
    startStop: '▶ Start',                       // + the stop name, leader only
    waitingLeader: 'Waiting for 👑',            // + leader name + "to start the next stop"
    lockedFirst: 'Locked: finish',              // + current stop name + "first"
    openNext: '📍 Next stop:',                  // bottom button on the trail, + stop name
    pausedAll: '⏸ The host paused the game. Hang tight!',
    teamDone: '🎉 Your team finished the whole year!',
    replayButton: '🔁 Play again:',             // + stop name, leader only, on a done stop
    replayNote: 'Your team keeps its better score.',
    replayWaiting: 'Want to play this again? Ask 👑', // + leader name + replayWaitingEnd
    replayWaitingEnd: 'to start it.',
    replayKept: '⭐ Counts for this stop:',      // + the better score, on the results after a replay
    waitingOthers: 'Waiting for the other teams…',
    // Once the team finished every stop, anyone on it can open the Year Overview from the roadmap
    openOverview: '📸 Open full overview + photos',
    backToRoadmap: '🗺️ Back to roadmap',
    // Leaving the room (button in the phone's top bar)
    leaveButton: '🚪 Leave',
    leaveConfirm: 'Leave this game? You can join again later with the room code.',
    roundMenu: '☰',                                // small menu button during a minigame
    roundMenuTitle: 'Menu',
    backToRoadmapStop: '🗺️ Back to roadmap',       // leader only: the whole team leaves the stop
    backToRoadmapConfirm: 'Take the whole team back to the roadmap? Progress in this stop is lost.',
    backToRoadmapNote: 'Only 👑 the leader can take the team back to the roadmap.',
    leaveRoom: '🚪 Leave room',
    // The leader's button at the top during an event (rounds may use their own label, e.g. "Skip senior").
    skipSection: '⏭ Skip section',
    skipSectionConfirm: 'Skip this part for the whole team and go to the next one?',
    skipToResults: '⏭ Skip event',
    skipToResultsConfirm: 'End this event for the whole team? You keep the points you have so far.',
    keepPlaying: 'Keep playing',
    leaveConfirmOwner: 'Leave and close your personal room? Everyone in it will be sent out.',
    // Personal rooms (a player makes their own room on /play: no host, every stop open)
    personalCreate: '🏠 Create personal room',
    personalCreateNote: 'No host needed: play on your own, or share your code so friends can join your team. Every stop is open.',
    personalRoom: '🏠 Your room:',               // + the code
    personalJoin: 'Friends join at',             // + site/play
    personalOpen: 'Every stop is open. Play them in any order!',
    personalBack: '🗺️ Roadmap',                  // the room maker's button during a stop
    personalBackConfirm: 'Leave this stop and go back to the roadmap? (Progress in this stop is lost.)',
    // Spectators: people who only watch the players' screens
    spectateJoin: '👀 Just watch (spectator)',
    spectateInstead: '👀 Just spectate',
    spectateNote: "You won't be a player in any round. When an event starts, you'll see your friends' screens live.",
    spectateConfirm: 'Stop playing and just watch? You can come back and play any time.',
    spectateTitle: '👀 Watching',
    spectatePick: 'Whose screen?',
    spectatePrev: 'Previous player',
    spectateNext: 'Next player',
    spectateMe: '👀 Spectator',
    spectatePlay: '🎮 Play',
    spectateNobody: 'Nobody to watch yet',
    spectateShare: 'Friends join with the code',  // + the code
    spectateLoading: 'Getting the screen of',     // + name
    spectateSlow: "Still nothing? Their phone may be asleep, or they need to refresh the page.",
    spectateFree: "👀 You'll join",             // + name + spectateFreeEnd
    spectateFreeEnd: 'when the next event starts',
    spectateBrowse: 'Until then, look around: tap any stop.',
    spectateKeepOpen: 'This is your room: keep this page open so the game keeps running.',
    watchedBy: '👀 Watching you:',               // + names
    // Welcome pop-up on each phone before the first stop opens (shown once per room).
    welcomeEmoji: '🎉',
    welcomeTitle: '2026 is over!',
    welcomeLine: "Let's review everything that happened this year!",
    welcomeNext: 'Next ▶',
  },
};
