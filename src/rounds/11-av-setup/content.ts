// Do AV: everything you can change lives here (names, noises, bookmarks,
// where each setting lives, timings, hints and every bit of text).
//
// Times are in milliseconds of PLAY time: 0 = the moment the pretend
// computer turns on (after the intro card). The round normally has NO timer
// (the core passes `untimed`): the team plays until all six boxes are done
// (the host can always end it). playMs below is only used when timed.

/** The six things that must all be true. Order = order of the boxes. */
export type ReqId = 'joined' | 'mic' | 'cam' | 'muteOnEntry' | 'noVideo' | 'quiet';
export const REQ_IDS: ReqId[] = ['joined', 'mic', 'cam', 'muteOnEntry', 'noVideo', 'quiet'];

/** The two host settings, and the two places a setting can live. */
export type SettingKey = 'muteOnEntry' | 'canStartVideo';
export type MenuId = 'hostTools' | 'participants';

/** Noises a participant can make (each is made in code, see sound.ts). */
export type NoiseKind = 'blender' | 'dog' | 'vacuum' | 'call';
/** Simple drawings for a participant's camera (see screens/Scenes.tsx). */
export type SceneKind = 'ceiling' | 'forehead' | 'thumb' | 'cooking' | 'cat' | 'fan' | 'car' | 'dark';
/** Little site icons in Chrome (see screens/icons.tsx Favicon). */
export type FaviconKind = 'zoom' | 'weather' | 'recipes' | 'church' | 'music' | 'page';

/** What opens a file that is not text (see screens/Files.tsx). */
export type OpenKind = 'photo' | 'video' | 'music' | 'slides' | 'doc' | 'sheet' | 'pdf' | 'installer' | 'zip' | 'unknown';
/** Useless drawings for pictures and video stills: a camera scene, or one of these (screens/Files.tsx). */
export type PicKind = SceneKind | 'blurry' | 'hallway' | 'snow' | 'sheep' | 'cable' | 'pattern' | 'screenshot' | 'scribble' | 'points' | 'countdown';

/**
 * One thing in the laptop's files. A folder has `kids`; a file has none.
 * A file with `text` opens in Notepad. Any other file opens a window by its
 * extension (content.extOpens: Photos, Media Player, PowerPoint, Setup, …)
 * or `opens`. Extras for that window, all optional:
 *   nope   the joke line shown in the window (else content.extNope for its extension)
 *   pic    the useless drawing a picture or video shows (else one picked from content.viewer.pics)
 *   shows  the lines inside: slide text, document lines, spreadsheet column A,
 *          receipt lines, the files in a .zip, the installer's title (first line)
 */
export interface FsItem { name: string; kids?: FsItem[]; text?: string; nope?: string; opens?: OpenKind; pic?: PicKind; shows?: string[] }

// These few are used by instructions.txt below, so they live up here.
// Change them here (content.settingsMenu etc. are these same values).

/** Where each host setting lives (like real Zoom: "Mute participants upon
 *  entry" is in the Participants panel's More menu, starting video is in Host Tools). */
const settingsMenu: Record<SettingKey, MenuId> = { muteOnEntry: 'participants', canStartVideo: 'hostTools' };
/** The steps in instructions.txt that open each menu (button names as the meeting shows them). */
const menuSteps: Record<MenuId, string[]> = {
  hostTools: ['In the meeting, click "Host Tools" (the shield, in the black bar at the bottom).'],
  participants: [
    'In the meeting, click "Participants" (the people icon, in the black bar at the bottom).',
    'A list of people opens on the right. At the very bottom of that list,',
    '   click "More ^" (next to Invite and Mute All).',
  ],
};
const settingLabel: Record<SettingKey, string> = { muteOnEntry: 'Mute participants upon entry', canStartVideo: 'Allow participants to start video' };
const doneHoldMs = 3_000; // all six must stay true this long

/**
 * The six boxes: icon, short label, hint (shown on the phone after a while),
 * the goal (`rule`) and the step-by-step `how` for instructions.txt.
 * A line in `how` that starts with spaces carries on the step above it.
 */
const reqs: Record<ReqId, { icon: string; label: string; hint: string; rule: string; how: string[] }> = {
  joined: { icon: '🚪', label: 'Joined', hint: "Are we in the Lord's Table meeting?",
    rule: "Join the Lord's Table Zoom meeting. The right one. Not any other meeting.",
    how: [
      'Open Google Chrome (NOT the Zoom app: nobody knows its password).',
      "Click the Lord's Table bookmark (in the bar under the address bar).",
      'Click "Join meeting".',
    ] },
  mic: { icon: '🎤', label: 'Our mic', hint: 'Is our mic on?', rule: 'Turn OUR mic on.',
    how: ['In the meeting, click "Unmute" (the microphone, bottom left).'] },
  cam: { icon: '📷', label: 'Our camera', hint: 'Is our camera on?', rule: 'Turn OUR camera on.',
    how: ['In the meeting, click "Start Video" (the camera, next to the mic).'] },
  muteOnEntry: { icon: '🛠', label: 'Mute on entry', hint: 'Participants → More: tick "Mute participants upon entry"',
    rule: `Turn ON "${settingLabel.muteOnEntry}" (so new people come in muted).`,
    how: [...menuSteps[settingsMenu.muteOnEntry], `Click "${settingLabel.muteOnEntry}" so it has a tick.`] },
  noVideo: { icon: '🙈', label: 'No video', hint: 'Host Tools: untick "Allow participants to start video"',
    rule: `Turn OFF "${settingLabel.canStartVideo}" (so nobody can turn their camera back on).`,
    how: [...menuSteps[settingsMenu.canStartVideo], `Click "${settingLabel.canStartVideo}" so it has NO tick.`] },
  quiet: { icon: '🤫', label: 'All quiet', hint: 'Is every participant muted with their camera off?',
    rule: 'Every participant is muted AND has their camera off. Every single one.',
    how: [
      'Open "Participants" (bottom bar) to see everyone.',
      'Next to each noisy person, click "Mute" and "Stop Video".',
      '   (Or click a person\'s video box for the same buttons.)',
    ] },
};

/** "   1. step" lines for one box. A line that starts with spaces carries on the step above. */
function howLines(how: string[]): string[] {
  let n = 0;
  return how.map((line) => (line.startsWith(' ') ? `      ${line.trim()}` : `   ${++n}. ${line}`));
}

/** instructions.txt: made from the rules above, so it always matches the game. */
const instructionsTxt = [
  'AV INSTRUCTIONS (read me!!)',
  '===========================',
  '',
  "Sunday worship is on Zoom. Get the Lord's Table meeting ready before worship starts at 10 AM.",
  'AV is DONE when ALL 6 boxes below are true at the same time.',
  '',
  ...REQ_IDS.flatMap((id, i) => [
    `[${i + 1}] ${reqs[id].icon} ${reqs[id].label.toUpperCase()}: ${reqs[id].rule}`,
    ...howLines(reqs[id].how),
    '',
  ]),
  'ALSO:',
  '  - People keep joining late, and one of them is always trouble.',
  '    Mute them and stop their video too.',
  `  - When all 6 are done, wait ${doneHoldMs / 1000} seconds. Don't touch anything!`,
  '',
  'ABOUT THE ZOOM APP:',
  '  The Zoom app on this laptop wants an email and password.',
  '  Nobody knows them. Do not bother. Use Google Chrome instead.',
  '',
  'Thank you for serving on AV! :)',
].join('\n');

export const content = {
  title: 'Do AV',
  instructions: 'Your team shares one pretend computer. Get the Lord\'s Table meeting ready before worship starts. Nobody should be making noise!',

  // ---- timing
  introMs: 15_000,         // intro card ("turn your sound up!") before the computer turns on; sooner once every online teammate taps I'm ready
  playMs: 180_000,         // 3 minutes (only when the round is timed)
  doneHoldMs,              // all six must stay true this long (set at the top of this file)
  baitLeaveMs: 3_000,      // leaving the Youth Group meeting takes this long
  fastFinishMs: 50_000,    // timed only: finishing this fast (or faster) gets the full speed bonus
  clockHour: 9,            // the taskbar clock's hour (9 = 9:xx AM); worship starts at 10 AM
  clockStartMin: 50,       // untimed: the taskbar clock starts at 9:50 AM, ticks once a minute, stops at 9:59

  // ---- crowd. Team size → number of participants (not counting the troll).
  crowdBySize: { 1: 8, 2: 8, 3: 9, 4: 10, 5: 12, 6: 14 } as Record<number, number>,
  crowdMax: 14,
  // Arrival waves (play time). The crowd is split evenly over the waves;
  // each person comes up to `waveSpreadMs` after the wave starts.
  waves: [6_000, 30_000, 55_000, 80_000, 105_000],
  waveSpreadMs: 4_000,
  // Chance a person WANTS to come in noisy / with camera on (the settings
  // decide if they can). Same for every team (from the round seed).
  noisyChance: 0.65,
  camOnChance: 0.75,
  // While "Allow participants to start video" is on, a stopped camera may turn
  // itself back on once, after this long.
  relightChance: 0.6,
  relightMs: 6_000,
  // Once requirements 1-5 are all true, everyone still to come arrives
  // within this long (no boring waits).
  rushMs: 5_000,

  // Funny made-up device names (never real people). Needs at least crowdMax.
  names: [
    'iPhone (3)', "Auntie's iPad", 'Galaxy S9', 'Zoom User', 'Living Room TV', 'Uncle Dave Laptop',
    "Grandma's Kindle", 'Pixel 4a', 'Kitchen iPad', 'DESKTOP-7Q2X', 'iPhone (12)', 'Mom', 'Car Screen',
    'Unknown Tablet', 'Galaxy Tab (2)', 'Smart Fridge',
  ],
  noises: ['blender', 'dog', 'vacuum', 'call'] as NoiseKind[],
  noiseLabel: { blender: '🌀 BLENDER', dog: '🐶 WOOF WOOF', vacuum: '🧹 VACUUM', call: '📞 "...no, I\'m on the other call"' } as Record<NoiseKind, string>,
  noiseIcon: { blender: '🌀', dog: '🐶', vacuum: '🧹', call: '📞' } as Record<NoiseKind, string>,
  scenes: ['ceiling', 'forehead', 'thumb', 'cooking', 'cat', 'fan', 'car'] as SceneKind[],
  sceneLabel: {
    ceiling: 'a ceiling', forehead: 'a forehead', thumb: 'a thumb', cooking: 'someone cooking',
    cat: 'a cat', fan: 'a ceiling fan', car: 'a car seat', dark: 'nothing',
  } as Record<SceneKind, string>,

  // ---- the troll
  troll: {
    name: 'iPhone (7)',
    returnName: 'iPhone (8)',
    afterAvOnMs: 4_000,   // arrives this long after our mic AND camera are both on
    leaveMs: 1_200,       // after being shut down, leaves after this long
    returnMs: 5_000,      // ... and rejoins this long after being shut down
    growMs: 15_000,       // their tile grows to full width over this long
  },
  trollReturns: true,     // false = the troll never comes back as iPhone (8)
  // Swappable media: put files with these names in src/rounds/11-av-setup/troll/.
  // Missing files are fine: the drawn teapot and the kazoo made in code are used.
  trollVideo: 'troll.mp4',
  trollSound: 'troll.mp3',

  // ---- where each host setting lives: set at the top of this file
  settingsMenu,

  // ---- our camera picture (public/private-photos/ is git-ignored).
  // If it is missing, a drawn church room is shown instead.
  cameraPhoto: '/private-photos/av-camera.jpg',

  // ---- hints
  hintEveryMs: 35_000,  // no progress this long → reveal the next box
  glowAfterMs: 25_000,  // ... and this long after that, the right button glows

  // ---- sound (only this round has sound)
  sound: {
    maxGain: 0.45,      // master volume cap (0-1). Keep it safe for ears.
    noiseGain: 0.18,    // each participant noise
    maxNoises: 3,       // at most this many noises at once
    kazooStart: 0.25,   // kazoo volume when the troll arrives (of the cap)
    kazooGrowPerSec: 0.04, // ... and how much louder each second
    kazooTempo: 1,      // 1 = normal speed
    cricketGain: 0.06,  // crickets in the empty Youth Group meeting (quiet)
    cricketEveryMs: 2_600, // about this long between chirps (a little random)
  },
  // Original kazoo jingle, about 6 s. [note, beats]; 'r' = rest. 1 beat = 0.25 s.
  kazooTune: [
    ['G4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['C5', 2], ['B4', 2],
    ['G4', 1], ['G4', 1], ['A4', 1], ['G4', 1], ['D5', 2], ['C5', 2],
    ['E5', 1], ['D5', 1], ['C5', 1], ['A4', 1], ['B4', 1], ['r', 1], ['G4', 2],
  ] as [string, number][],

  // ---- the six boxes: set at the top of this file (instructions.txt uses them)
  reqs,

  // ---- the pretend laptop screen (shown like a remote desktop / VM window).
  // The screen is drawn at this fixed size, like a real laptop. On a phone
  // you scroll (drag) around it; the zoom buttons above it change the size.
  vm: {
    width: 1280,
    height: 720,
    machine: 'CBM-AV-LAPTOP',
    sessionLabel: 'Remote session',
    connected: 'Connected',
    zoomSteps: [0.5, 0.75, 1, 1.25], // zoom - / + buttons step through these
    startZoom: 1,                     // 1 = 100% (true laptop size)
    fitLabel: 'Fit',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', zoomToggle: 'Fit the whole screen / back to 100%',
    panHint: 'Drag to look around the screen',
    date: '11/22/2026',               // the taskbar date (a Sunday)
    user: 'AV Team',
  },

  // ---- desktop. The desktop icons are This PC, Recycle Bin, Chrome, Zoom,
  // then everything in the "Desktop" folder of `fs` below.
  desktop: {
    wallpaperText: 'CBM AV Booth',
    chromeName: 'Google Chrome',
    zoomName: 'Zoom Workplace',
    thisPc: 'This PC',
    desktopFolder: 'Desktop',   // the folder in `fs` whose things are on the desktop
    trashFolder: 'Recycle Bin', // the folder in `fs` the Recycle Bin icon opens
    explorerName: 'File Explorer',
    notepadName: 'Notepad',
    settingsName: 'Settings',
    searchText: 'Search',
    startPinned: 'Pinned',
    startAll: 'All apps',
    startRecommended: 'Recommended',
    startSearch: 'Search for apps, settings, and documents',
    // Start menu "Recommended": paths in `fs` (only files).
    startRecent: [
      ['Desktop', 'instructions.txt'],
      ['Documents', 'mic batteries list.txt'],
      ['Documents', 'Announcements', 'announcement DRAFT.txt'],
      ['Documents', 'Sign-ups', 'potluck sign-up.txt'],
    ],
    // Extra start menu apps that do nothing but show a joke.
    jokeApps: [
      { name: 'Calculator', icon: '🧮', nope: '2 + 2 = worship at 2' },
      { name: 'Photos', icon: '🖼️', nope: '4,812 blurry photos of the projector.' },
      { name: 'Slides', icon: '📊', nope: 'The slides are in final_FINAL_v7. Probably.' },
      { name: 'Music', icon: '🎵', nope: 'Not now. The kazoo is coming.' },
      { name: 'Weather', icon: '⛅', nope: '☀️ 21°. Perfect worship weather.' },
    ],
    settingsNope: 'Settings: everything is fine. Probably.',
    powerNope: "Don't you dare turn off the AV laptop.",
    trayNope: 'Wi-Fi: CBM-Guest · Connected',
    explorerEmpty: 'This folder is empty.',
    explorerItems: (n: number) => `${n} ${n === 1 ? 'item' : 'items'}`,
    explorerNope: 'Not today. Just open things.',
    notepadMenu: ['File', 'Edit', 'View'],
    notepadNope: 'Read only. Somebody locked it in 2019.',
    notepadStatus: ['Ln 1, Col 1', '100%', 'Windows (CRLF)', 'UTF-8'],
  },

  // ---- the laptop's files (File Explorer). Folders have `kids`.
  // Junk and distractions only: no real people, no clues except instructions.txt.
  fs: {
    name: 'This PC',
    kids: [
      { name: 'Desktop', kids: [
        { name: 'instructions.txt', text: instructionsTxt },
        { name: 'final_FINAL_v7', kids: [
          { name: 'final_FINAL_v7.pptx' }, { name: 'final_FINAL_v7 (1).pptx', shows: ['Welcome!', 'Click to add subtitle'] },
          { name: 'final_FINAL_v8_dont_use.pptx', shows: ['DO NOT USE', '(why did you open it)'] },
          { name: 'actually_final.pptx', shows: ['Welcome to wors', 'Click to add subtitle'] },
        ] },
        { name: 'do not touch', kids: [
          { name: 'I said do not touch.txt', text: 'I said DO NOT TOUCH.\n\n...\n\nok fine. there is nothing here. go set up the meeting.' },
          { name: 'ok you can look.txt', text: 'see? nothing.\n\n(the snacks are in the cupboard under the sound desk)' },
          { name: 'nothing here.zip', shows: ['nothing here (1).zip', 'still nothing.txt', 'told you.txt'] },
        ] },
        { name: 'Worship Slides 2024', kids: [
          { name: 'Easter', kids: [{ name: 'Easter service FINAL.pptx', shows: ['He is risen!', 'Click to add subtitle'] }, { name: 'Easter service FINAL (2).pptx' }] },
          { name: 'Christmas', kids: [{ name: 'Carols - all 47 verses.pptx', shows: ['Verse 1 of 47', 'Click to add text'] }, { name: 'snow background.jpg', pic: 'snow' }] },
          { name: 'Song lyrics 2019.ppt', shows: ['Song lyrics', '(the lyrics are on the other laptop)'] },
          { name: 'Verse in Comic Sans.ppt', shows: ['In the beginning…', '(in Comic Sans)'] }, { name: 'Blank slide 47.ppt' },
        ] },
        { name: 'OLD do not delete', kids: [
          { name: 'OLD', kids: [
            { name: 'OLDER', kids: [
              { name: 'why are you still clicking.txt', text: 'Congratulations, you found the bottom.\n\nWorship is starting. Go back up!' },
            ] },
            { name: 'old_old_backup.zip', shows: ['old_old_old_backup.zip', 'backup of the backup.zip'] },
          ] },
          { name: 'AV checklist (2019, OUTDATED).txt', text: 'AV CHECKLIST (2019)\n\n1. Find the HDMI cable.\n2. Find the OTHER HDMI cable.\n3. Blow on the cable.\n4. Pray.\n\n(This list is OLD. Use instructions.txt on the desktop.)' },
        ] },
        { name: 'New folder (3)', kids: [
          { name: 'New folder (4)', kids: [
            { name: 'New folder (5)', kids: [] },
          ] },
          { name: 'New Text Document.txt', text: '' },
        ] },
        { name: "Pastor's memes", kids: [
          { name: 'sheep_wearing_sunglasses.jpg', pic: 'sheep' }, { name: 'when the sermon has 4 points.png', pic: 'points' },
          { name: 'potluck_hype.gif', pic: 'cooking', nope: 'It is a GIF. It does not move. Nobody knows why.' },
        ] },
      ] },
      { name: 'Documents', kids: [
        { name: 'instructions.txt', text: instructionsTxt },
        { name: 'Announcements', kids: [
          { name: 'announcement DRAFT.txt', text: 'ANNOUNCEMENTS (draft)\n\n- Potluck after service! Bring a dish. Not jello. We have enough jello.\n- Youth group meets Friday at\n- \n\n(finish this before Sunday!!!)' },
          { name: "last year's announcements.doc", shows: ['ANNOUNCEMENTS', '', '- Potluck after service!', '- Bring a dish. Not jello.', '- ', '(the rest of this page is empty)'] },
        ] },
        { name: 'Sign-ups', kids: [
          { name: 'potluck sign-up.txt', text: 'POTLUCK SIGN-UP\n\nRice ............ 6 people\nRice (more) ..... 3 people\nDessert ......... nobody\nVegetables ...... nobody\nPlates .......... ???\n\nPlease sign up for something that is not rice.' },
          { name: 'snack schedule.txt', text: 'SNACK SCHEDULE\n\nWeek 1: chips\nWeek 2: chips (different flavour)\nWeek 3: fruit (nobody ate it)\nWeek 4: chips again' },
          { name: 'volunteer roster.xlsx', shows: ['VOLUNTEERS', 'Week 1: ???', 'Week 2: ???', 'Week 3: ???', 'Week 4: you?'] },
        ] },
        { name: 'Sermon notes', kids: [
          { name: 'sermon notes (cannot read my handwriting).jpg', pic: 'scribble', nope: 'Nobody can read this. Not even the person who wrote it.' },
          { name: 'outline.txt', text: 'Point 1:\nPoint 2:\nPoint 3:\nPoint 4: (there are always 4)' },
        ] },
        { name: 'mic batteries list.txt', text: 'MIC BATTERIES\n\nMic 1: new\nMic 2: dead\nMic 3: dead (replaced, still dead)\nMic 4: missing since the retreat\nHeadset: beeps when it is sad\n\nBUY MORE AA BATTERIES' },
        { name: 'projector remote.txt', text: 'The projector remote is NOT in the drawer.\nIt was never in the drawer.\nCheck behind the piano.' },
        { name: 'Wi-Fi password.txt', text: 'Wi-Fi: CBM-Guest\nPassword: ask at the front desk\n\n(this is not the Zoom password. nobody knows the Zoom password.)' },
      ] },
      { name: 'Downloads', kids: [
        { name: 'ZoomInstaller.exe', shows: ['Installing Zoom Workplace'] },
        { name: 'ZoomInstaller (1).exe', shows: ['Installing Zoom Workplace (again)'] },
        { name: 'ZoomInstaller (2).exe', shows: ['Installing Zoom Workplace (again, again)'] },
        { name: 'ChromeSetup.exe', shows: ['Installing Google Chrome'], nope: 'Chrome is already installed. It is right there on the desktop.' },
        { name: 'projector_driver_v2_FINAL.msi', shows: ['Projector Driver v2 Setup'] },
        { name: 'free_church_fonts.zip', shows: ['Comic Sans (again).ttf', 'Papyrus.ttf', 'Wingdings.ttf', 'Totally Free Font (trial).ttf'] },
        { name: 'worship_backgrounds_4K.zip', shows: ['sunset over a lake.jpg', 'sunset over a lake (2).jpg', 'another sunset.jpg', 'beach.jpg (absolutely not)', 'mountain with words on it.jpg'] },
        { name: 'receipt (1).pdf', shows: ['RECEIPT', '', '1 × HDMI cable ............ $4.99', '1 × the OTHER HDMI cable .. $4.99', '', 'TOTAL ..................... $9.98'] },
        { name: 'receipt (2).pdf', shows: ['RECEIPT', '', '48 × AA batteries ......... $19.99', '', '(still not enough batteries)'] },
        { name: 'how to fix echo.txt', text: 'HOW TO FIX ECHO\n\n1. Turn the speakers down.\n2. No, the OTHER speakers.\n3. Is someone in the meeting twice? Mute them.' },
      ] },
      { name: 'Pictures', kids: [
        { name: 'Youth photos (TODO)', kids: [
          { name: 'IMG_0001.jpg', pic: 'ceiling', nope: 'A lovely photo of the ceiling.' },
          { name: 'IMG_0002 (blurry).jpg', pic: 'blurry' }, { name: 'IMG_0003 (thumb in the way).jpg', pic: 'thumb', nope: 'Great thumb. Nothing else.' },
        ] },
        { name: 'Screenshots', kids: [
          { name: 'Screenshot 2026-11-15 101502.png', pic: 'screenshot' }, { name: 'Screenshot 2026-11-15 101503.png', pic: 'screenshot', nope: 'The same screenshot. One second later.' },
        ] },
        { name: 'projector test pattern.png', pic: 'pattern', nope: 'The projector has never looked this good.' },
      ] },
      { name: 'Videos', kids: [
        { name: 'Sermon recordings', kids: [
          { name: 'sermon 2026-11-01.mp4', pic: 'hallway', nope: 'The camera was pointing at the hallway. For 47 minutes.' },
          { name: 'sermon 2026-11-08 (no audio).mp4', pic: 'forehead' },
          { name: 'sermon 2026-11-15 (mic was off).mp4', pic: 'ceiling' },
        ] },
        { name: 'countdown timer 5 min.mp4', pic: 'countdown', nope: 'It is stuck on 5:00. Like every Sunday.' },
      ] },
      { name: 'Music', kids: [
        { name: 'Worship practice', kids: [{ name: 'practice take 1.mp3' }, { name: 'practice take 14.mp3' }] },
        { name: 'kazoo practice.mp3', nope: '🎺 Not now. You will hear enough kazoo soon.' },
      ] },
      { name: 'Recycle Bin', kids: [
        { name: "last year's announcements (old).doc", shows: ['ANNOUNCEMENTS (OLD)', '', '- Potluck after service!', '(this is the same as the new one)'] },
        { name: 'potluck sign-up (empty).xls' }, { name: 'mystery_cable.jpg', pic: 'cable', nope: 'Nobody knows what this cable is for. Do not throw it away.' },
      ] },
    ],
  } as FsItem,
  // What window a file that is not a .txt opens (by extension). Anything
  // else opens "How do you want to open this file?". A file's own `opens` wins.
  extOpens: {
    jpg: 'photo', png: 'photo', gif: 'photo', mp4: 'video', mp3: 'music',
    ppt: 'slides', pptx: 'slides', doc: 'doc', docx: 'doc', xls: 'sheet', xlsx: 'sheet',
    pdf: 'pdf', exe: 'installer', msi: 'installer', zip: 'zip',
  } as Record<string, OpenKind>,
  // The joke line shown in that window (by extension). A file's own `nope` wins.
  extNope: {
    ppt: 'Read-only. Someone has it open on another laptop. Since 2024.', pptx: 'Read-only. Someone has it open on another laptop. Since 2024.',
    doc: 'Word wants a licence key. Read-only for now.', docx: 'Word wants a licence key. Read-only for now.',
    xls: 'Excel wants a licence key. Read-only for now.', xlsx: 'Excel wants a licence key. Read-only for now.',
    jpg: '1 of 4,812 blurry photos.', png: '1 of 4,812 blurry photos.', gif: '1 of 4,812 blurry photos.',
    zip: 'Extracting… 0%… 0%… never mind.', exe: 'Nothing useful gets installed today.', msi: 'Nothing useful gets installed today.',
    pdf: 'The PDF reader wants an update first. Later.', mp4: 'The video player is broken. Also the sermon has no audio.', mp3: 'No speakers selected. 🤷',
  } as Record<string, string>,
  // Bits of those windows (screens/Files.tsx).
  viewer: {
    // Pictures/videos with no `pic` get one of these (always the same one for the same file name).
    pics: ['blurry', 'thumb', 'ceiling', 'hallway', 'cat', 'fan'] as PicKind[],
    apps: {
      photo: 'Photos', video: 'Media Player', music: 'Media Player', slides: 'PowerPoint', doc: 'Word', sheet: 'Excel',
      pdf: 'PDF Reader', installer: 'Setup', zip: 'File Explorer', unknown: 'Open with',
    } as Record<OpenKind, string>,
    readOnly: 'READ-ONLY',
    toolNope: '🤷 That button does nothing useful either.',
    photoTools: ['Zoom', 'Rotate', 'Edit', 'Delete', '…'],
    play: 'Play',
    buffering: 'Buffering…',
    mediaTime: '0:00',
    videoLength: '47:12',
    musicLength: '0:03',
    slideDefault: ['Click to add title', 'Click to add subtitle'],
    slideCount: 'Slide 1 of 1',
    docDefault: ['', '', '(this document is empty)'],
    docCount: (n: number) => `Page 1 of 1   ${n} words`,
    sheetDefault: [] as string[],
    sheetCols: ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'],
    sheetRows: 14,
    pdfDefault: ['(this page is blank on purpose)'],
    pdfPages: 'Page 1 / 1',
    installTitle: (file: string) => `Installing ${file}`,
    installStuckAt: 99,      // the bar climbs to this % and stays there
    installClimbMs: 4_000,   // ... over this long
    installErrorMs: 8_000,   // then this long after opening, the error
    installStatus: (pct: number) => `Installing… ${pct}%`,
    installError: 'Setup could not continue. Error 0x0000BEEF.',
    installCancel: 'Cancel', installRetry: 'Retry', installNext: 'Next >',
    zipDefault: ['New folder.zip', 'New folder (2).zip'],
    zipExtract: 'Extract all',
    zipNope: "It's a zip. Extract it first. (You can't.)",
    zipItems: (n: number) => `${n} ${n === 1 ? 'item' : 'items'} (compressed)`,
    unknownTitle: 'How do you want to open this file?',
    unknownApps: ['Look for an app in the Store', 'Notepad (it will be gibberish)', 'Ask the AV person (you are the AV person)'],
    unknownNope: 'No app can open this. Not today.',
  },

  // ---- Chrome: bookmarks. `go`: what tapping it does ('dead' = a site that
  // can't be reached, at `url`). `icon`: its little site icon.
  bookmarks: [
    { label: "Lord's Table", go: 'join', icon: 'zoom' },
    { label: 'Youth Group', go: 'bait', icon: 'zoom' },
    { label: 'Weather', go: 'weather', icon: 'weather' },
    { label: 'Potluck Recipes', go: 'recipes', icon: 'recipes' },
    { label: 'Church Website', go: 'dead', icon: 'church', url: 'cbm-church.pretend' },
    { label: 'Song Lyrics', go: 'dead', icon: 'music', url: 'lyrics.pretend/amazing-grace' },
  ] as { label: string; go: 'join' | 'bait' | 'weather' | 'recipes' | 'dead'; icon: FaviconKind; url?: string }[],
  pages: {
    blank: { title: 'New Tab', body: '' },
    weather: { title: 'Weather', body: '☀️ 18°, sunny. 100% chance of worship at 10 AM.', place: 'Church parking lot · Sunday',
      hourly: ['8 AM ☀️ 15°', '9 AM ☀️ 17°', '10 AM ⛪ 18°', '11 AM ☀️ 19°', '12 PM 🍲 20°', '1 PM 🌤️ 21°'] },
    recipes: { title: 'Potluck Recipes', body: '🍲 Step 1: make way too much rice. Step 2: there is no step 2.', by: 'by Auntie · 4,812 comments',
      side: ['Fried rice (for 300)', 'Mystery casserole', 'Jello, but green', 'Tea eggs, again'] },
  },
  appName: 'Zoom',
  // The join page (no passcode: nothing in this game asks for one).
  join: {
    meetingId: '815 2026 1122',
    yourName: 'CBM AV',
    remember: 'Remember my name for future meetings',
    previewOff: 'Your camera is off',
    previewNote: 'You can turn on your mic and camera after you join.',
    terms: 'By clicking "Join", you agree to be on time for worship.',
    nav: ['Products', 'Solutions', 'Resources', 'Plans & Pricing'],
    navRight: ['Join', 'Host', 'Sign in'],
    heading: 'Join Meeting',
    idLabel: 'Meeting ID',
    nameLabel: 'Your Name',
  },
  // Bits of Chrome. The address bar can be typed in; every typed address
  // shows "This site can't be reached".
  browserText: {
    newTab: 'New Tab',
    search: 'Search Google or type a URL',
    googleWord: 'Google',
    tabNope: 'One tab is plenty.',
    menuNope: 'Chrome settings: all good.',
    starNope: '⭐ Already bookmarked. Use the bookmarks bar!',
    profile: 'AV',
    reload: 'Reload',
    noSite: {
      title: "This site can't be reached",
      typo: (host: string) => `Check if there is a typo in ${host}.`,
      tryLabel: 'Try:',
      tries: ['Checking the connection', 'Checking the proxy, firewall, and DNS configuration', 'Using the bookmarks bar instead'],
      code: 'DNS_PROBE_FINISHED_NXDOMAIN',
    },
  },
  // The on-phone typing box (shown big above the laptop while you type, so
  // the phone does not zoom in). Nothing typed is saved or sent anywhere.
  typing: {
    url: 'Chrome address bar',
    urlPlaceholder: 'Type a website or search',
    email: 'Zoom: email',
    pass: 'Zoom: password',
    go: 'Go',
    next: 'Next',
    signIn: 'Sign In',
    cancel: 'Cancel',
  },
  // The Zoom desktop app: a sign-in nobody can get past (a dead end; join
  // through Chrome instead). What is typed stays on this phone and is wiped.
  zoomApp: {
    window: 'Zoom Workplace',
    heading: 'Sign in',
    emailLabel: 'Email', emailPlaceholder: 'Enter your email address',
    passLabel: 'Password', passPlaceholder: 'Enter your password',
    forgot: 'Forgot password?',
    forgotNope: 'The reset email goes to an account nobody has opened since 2019.',
    keep: 'Keep me signed in',
    signIn: 'Sign In',
    error: 'Incorrect email or password.',
    errorTip: 'Nobody knows the AV login. Join through the bookmarks in Google Chrome instead.',
    or: 'or sign in with',
    others: ['SSO', 'Google', 'Apple', 'Facebook'],
    othersNope: 'That account is locked too. Use Chrome!',
    joinMeeting: 'Join a meeting',
    joinNope: 'Meeting links open in Google Chrome. Use the bookmarks!',
  },
  // The meeting app's buttons that are only for show.
  meetingText: {
    window: 'Zoom Meeting',
    view: 'View',
    gallery: 'Gallery',
    mute: 'Mute', unmute: 'Unmute',
    startVideo: 'Start Video', stopVideo: 'Stop Video',
    chat: 'Chat', share: 'Share', record: 'Record', reactions: 'Reactions', more: 'More',
    leave: 'Leave',
    chatNope: '💬 37 new messages: "is it starting yet??"',
    shareNope: 'Nothing to share yet. The slides are still in final_FINAL_v7.',
    recordNope: '⏺ Recording… just kidding.',
    reactNope: '👏',
    invite: 'Invite',
    muteAll: 'Mute All',
    muteAllNope: 'Nice try. One at a time! 😈',
    search: 'Search',
    host: '(Host, me)',
    audioMenu: 'Select a Microphone',
    speakerMenu: 'Select a Speaker',
    cameraMenu: 'Select a Camera',
    mics: ['Microphone Array (Built-in)', 'USB Audio Mixer (Booth)'],
    speakers: ['Speakers (Built-in Audio)', 'Sanctuary PA (HDMI)'],
    cameras: ['Booth Camera (USB)', 'Built-in Webcam'],
    testAudio: 'Test Speaker & Microphone…',
    audioSettings: 'Audio Settings…',
    videoSettings: 'Video Settings…',
    background: 'Choose Virtual Background…',
    backgroundNope: 'Virtual background: "Beach". Absolutely not.',
    testNope: '🔔 Ding! (pretend)',
    moreItems: ['Settings…', 'Captions', 'Breakout Rooms', 'Apps'],
    moreNope: 'Not needed today.',
    rename: 'Rename', pin: 'Pin', renameNope: 'Renamed to "Bob". Just kidding.',
    settingsTitle: 'Settings',
    settingsTabs: ['General', 'Video', 'Audio', 'Share Screen', 'Background & Effects', 'Recording', 'Accessibility'],
    speaker: 'Speaker', microphone: 'Microphone', camera: 'Camera',
    testSpeaker: 'Test Speaker', testMic: 'Test Mic',
    outputLevel: 'Output Level:', inputLevel: 'Input Level:', volume: 'Volume:',
    autoAdjust: 'Automatically adjust microphone volume',
    hd: 'HD', mirror: 'Mirror my video', touchUp: 'Touch up my appearance',
    generalLines: ['Start Zoom when the laptop turns on', 'Ask me to confirm when I leave a meeting', 'Show my meeting duration'],
    leaveTitle: 'Leave meeting?',
    leaveMeeting: 'Leave Meeting',
    cancel: 'Cancel',
    meetingInfo: 'Meeting info',
    participantsJokes: ['Allow participants to rename themselves', 'Play sound when someone joins'],
  },
  // What Chrome's address bar shows for each page.
  address: { blank: '', weather: 'weather.pretend', recipes: 'recipes.pretend', join: 'zoom.us/j/81520261122', baitJoin: 'zoom.us/j/77700002026' },

  // ---- every other bit of text
  text: {
    goal: "Get the Lord's Table meeting ready. Nobody should be making noise.",
    introTitle: '🎛️ You are on AV today!',
    soundUp: 'Turn your volume UP!',
    soundBlast: 'sound: ON FULL BLAST',
    ready: "I'm ready!",
    readyDone: '✓ Ready!',
    startsIn: 'Computer turns on in',
    skipNote: 'Everyone ready = it turns on right away ({n}/{total} ready)',
    sharedNote: 'Your whole team shares ONE computer. Anyone can tap anything.',
    worshipIn: 'Worship starts in',
    worshipStarted: 'Worship started!',
    getReady: 'Get the meeting ready!',  // top bar when there is no timer
    mute: '🔇', unmute: '🔊',
    muteLabel: 'Mute this phone', unmuteLabel: 'Sound on',
    joinTitle: "Lord's Table",
    joinSub: 'Sunday worship · Host: You',
    baitJoinSub: 'Friday night · Host: You',  // the Youth Group join page (looks like the real one)
    baitMeetingId: '777 0000 2026',
    joinButton: 'Join meeting',
    baitTitle: 'Youth Group',
    baitEmpty: "You are the only one here. It's not even 10 AM.",
    baitWaiting: 'Waiting for others to join…',
    cricketCaption: '🦗 chirp… chirp…',  // shown in the empty room (for silent phones too)
    leave: 'Leave',
    leaving: 'Leaving…',
    leaveConfirm: 'Are you sure? Everyone will text you.',
    me: 'You (Host)',
    hostTools: 'Host Tools',
    participantsTitle: 'Participants',
    settingLabel,
    jokeSettings: ['Add confetti to everyone', 'Rename everyone to "Bob"'],
    jokeNope: '🙅 Not today.',
    fileNope: '🤷 Nothing useful in here.', // a file with no text and no message for its extension
    muted: '✓ Muted',
    videoStopped: '✓ Video off',
    close: 'Close',
    moreTiles: (n: number) => `+${n} more`,
    waitingFor: (n: number) => `${n} more ${n === 1 ? 'person is' : 'people are'} still joining…`,
    holding: 'Hold it… don\'t touch anything!',
    defeated: 'defeated 😔',
    avDone: 'AV IS DONE!',
    doneLine: "AV isn't that hard right? No need to do puzzles :)", // *word* = italic; also on the results screen
    doneIn: 'Done in',
    otherTeams: 'Other teams',
    teamDone: 'done',
    timeUpTitle: '⛪ Worship started!',
    timeUpSub: (n: number) => `${n} of 6 ready. Good effort, AV team!`,
    nobodyYet: 'Nobody else here yet.',
    camAlt: 'Our camera: the church room',
    trollCaption: '🎺 KAZOO',
    trollScene: 'a dancing teapot',
    hint: '💡',
  },

  // ---- score: no timer: finished = 100 (60 + 40).
  // With a timer: finished = 60 + up to 40 for speed.
  // Not finished (the host ended it): 8 per true box.
  scoreFinished: 60,
  scoreSpeedMax: 40,
  scorePerReq: 8,
};

export type AvContent = typeof content;
