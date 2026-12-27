// Everything you might want to tweak for the Hike round lives here:
// rules, timings, speeds, the trail, every trap and all on-screen text.
//
// World units: about 380 units fit across a phone screen (1 unit ≈ 1 pixel).
// x goes right, y goes UP the mountain. The trail is a chain of points
// [x, y, halfWidth]; hikers can walk anywhere within halfWidth of the chain.
// Everything else is a raised grass plateau you cannot climb.
//
// THE LEVEL: a chain of "encounters" (rooms with ONE tree puzzle each)
// joined by short calm corridors. There is no background forest: every tree
// you see is a trap or a harmless decoy, and they all look the same.
//
// THE RULE: no tells. Trap trees look exactly like the decoy trees, nothing
// shakes or glows. Teams learn by dying, by the graves, and by shouting.
// Everything is in the same place with the same timing every time.
// Nobody runs out of lives: you die, you pop back at YOUR last checkpoint. The
// answers are in the README ("How to beat each trap").
import type { TrapDef } from './traps/types';

type P = [number, number, number];

// ----------------------------------------------------------- the trail --
const main: P[] = [
  // ---- Section 1: Nice walk ----
  [0, 0, 75], [0, 150, 60],
  [0, 330, 64], // E1 the first tree (beside this bend)
  [200, 380, 52], [400, 430, 52],
  [460, 560, 80], // E2 the decoy fork: left (with a tree) or right (empty)?
  [360, 700, 60], // left fork, with the harmless tree
  [460, 840, 64], // the forks meet again
  [460, 1180, 52], // E3 timed fall
  [260, 1290, 52],
  [200, 1440, 92], // E4 don't swing wide (a lone tree just left of the way)
  [200, 1590, 48], [200, 1900, 42], // E5 the swinger
  [200, 2040, 110], [200, 2120, 110], // Rest stop 1
  // ---- Section 2: GPS lost ----
  [200, 2250, 72], [200, 2700, 72], // E6 the shooter lane
  [220, 2770, 80], // the shooter stands at the far end
  [330, 2800, 48],
  [450, 2830, 88], // E7 hug the tree (a lone tree; something waits on the wide side)
  [600, 2860, 52],
  [600, 2900, 50], [600, 3170, 50], // E8 the roller (stairs)
  [600, 3260, 60],
  [600, 3420, 92], // E9 the gate: plate room
  [600, 3500, 46], [600, 3660, 46], // the gate, then the second plate
  [600, 3700, 72], [600, 4130, 72], // E10 root patch
  [600, 4250, 90], // E11 the lying sign (the dead end goes right)
  [400, 4370, 50], [400, 4560, 55], // E12 the pistol tree beside this corridor
  [400, 4720, 60], // a fake rest stop in a pocket to the right
  [400, 4880, 52],
  [400, 5020, 110], [400, 5100, 110], // Rest stop 2
  // ---- Section 3: Almost there ----
  [400, 5230, 70], [400, 5250, 22], [400, 5450, 22], [400, 5470, 70], // E13 log bridge
  [400, 5545, 95], // E14 hug the tree again
  [400, 5600, 56], [1060, 5600, 56], // E15 the cannon (it shoots down this corridor)
  [1100, 5720, 56], [1100, 5900, 160], [1100, 6080, 56], // E16 the wanderer's room
  [1100, 6170, 48],
  [1100, 6260, 105], [1100, 6650, 105], // E17 double fall
  [1100, 6740, 56], [1100, 7120, 44], // E18 twin pistols
  [1100, 7240, 100], // E19 the fake flag is straight on...
  [1260, 7300, 38], [1300, 7480, 38], [1300, 7560, 64], // ...the real one up this little side path (last point = summit)
];

const branches: { id: string; points: P[] }[] = [
  { id: 'fork-right', points: [[460, 560, 80], [560, 700, 52], [460, 840, 64]] }, // E2: the empty fork (a tree sprouts here)
  { id: 'deadend-sign', points: [[600, 4250, 90], [790, 4330, 44], [900, 4470, 80]] }, // E11: where the sign points
  { id: 'fake-rest', points: [[400, 4720, 60], [540, 4760, 40], [610, 4790, 95]] }, // the fake rest stop pocket
  { id: 'fake-flag', points: [[1100, 7240, 100], [1100, 7460, 70]] }, // E19: the fake flag
];

// The practice area is separate (everyone moves to the trailhead when it ends).
const practicePath: P[] = [[-1600, -500, 95], [-1600, -150, 95], [-1460, 40, 95]];

// ----------------------------------------------------------------- traps --
// angle = the direction a tree falls/aims in world degrees: 0 right, 90 up,
// 180 left, 270 down. h = tree height = how far it reaches when it falls.
// Trap ids: letters, digits and "-", and never ending in "-<number>".
//
// The pistol's shot, the same for every pistol tree: it pops out (popMs),
// fires its first bullet aimMs after you step on the trigger, then one every
// gapMs for burstMs. Bullets fly `speed` units a second, bulletR wide.
const pistolShot = { type: 'pistol', popMs: 250, aimMs: 300, burstMs: 600, gapMs: 100, speed: 900, bulletR: 7 };

// Every rest stop has a shade tree here (from the rest stop's centre). At the
// fake one, that tree is the trap: it falls over towards `angle` (0 = right)
// across the seats.
const restStopTree = { dx: -115, dy: 10, h: 190, angle: 0, kind: 0 };
const restStopTreeDef = { treeDx: restStopTree.dx, treeDy: restStopTree.dy, h: restStopTree.h, angle: restStopTree.angle, kind: restStopTree.kind };
// Re-arming trees (slammer, swinger, roller, pancake, cannon, pistol) are
// ready again `rearmMs` (below) after their move is over. The other trees
// that wait for you (sprouter, closer, fake rest stop, fake flag) go back
// to new `onceResetMs` after they went off, so the next hiker falls for
// them too. A trap can have its own `resetMs` (0 = never goes back).
const traps: TrapDef[] = [
  // ---- Section 1: Nice walk ----
  // E1 The first tree: slams across the path when you come near, lies there, stands back up.
  { id: 'e1-slam', type: 'slammer', x: -46, y: 270, angle: 0, h: 150, delayMs: 150, fallMs: 240, lieMs: 1500, riseMs: 500, triggerX: 0, triggerY: 270, triggerRadius: 70 },
  // E2 The decoy fork: the visible tree is harmless; the empty fork sprouts one under you.
  { id: 'e2-decoy', type: 'decoy', x: 360, y: 700, h: 130 },
  { id: 'e2-sprout', type: 'sprouter', x: 560, y: 700, r: 36, h: 140, delayMs: 120, growMs: 160, triggerRadius: 42 },
  // E3 Timed fall: falls across the corridor on a steady rhythm.
  { id: 'e3-fall', type: 'fallingTree', x: 532, y: 1010, angle: 180, h: 150, periodMs: 2400, fallMs: 300, lieMs: 900, riseMs: 500 },
  // E4 Don't swing wide: walking right past this tree is fine. Swing wide round it
  // (to the right) and it hops over and pancakes you.
  { id: 'e4-pancake', type: 'pancake', x: 165, y: 1450, h: 140, landX: 262, landY: 1470, r: 44, delayMs: 100, hopMs: 350, lieMs: 900, triggerX: 270, triggerY: 1420, triggerRadius: 34 },
  // E5 The swinger: a branch sweeps across, waits, sweeps back, re-arms.
  { id: 'e5-swing', type: 'swinger', x: 270, y: 1720, rest: 90, sweep: 100, len: 150, h: 130, delayMs: 250, swingMs: 450, holdMs: 400, triggerX: 200, triggerY: 1625, triggerRadius: 32 },

  // ---- Section 2: GPS lost ----
  // E6 The shooter lane: acorns down the lane; hide behind the boulders.
  {
    id: 'e6-shoot', type: 'shooter', x: 200, y: 2810, h: 140, range: 600, aimAngle: 270, spread: 30, reactMs: 350, cooldownMs: 1700, speed: 420, acornR: 8,
    rocks: [[160, 2330, 24], [245, 2440, 24], [158, 2550, 24], [242, 2650, 22]],
  },
  // E7 Hug the tree: the lone tree does nothing. Give it a wide berth (along
  // the bottom of the room) and the tree just off the path there falls on you.
  // (Trees that fall straight up or down the screen are hard to see: use left/right.)
  { id: 'e7-decoy', type: 'decoy', x: 455, y: 2872, h: 130 },
  { id: 'e7-slam', type: 'slammer', x: 548, y: 2770, angle: 180, h: 140, delayMs: 150, fallMs: 240, lieMs: 1200, riseMs: 500, triggerX: 455, triggerY: 2778, triggerRadius: 30 },
  // E8 The roller: step on the stairs and a log rolls down them.
  { id: 'e8-roll', type: 'roller', x: 600, y: 2900, length: 270, w: 50, delayMs: 550, rollSpeed: 330, triggerX: 600, triggerY: 2915, triggerRadius: 32 },
  { id: 'e8-decoy', type: 'decoy', x: 672, y: 3200, h: 130 }, // the log seems to come from this tree
  // E9 The gate: open while someone is on a plate (+ holdMs). The tree slaps the first plate if held too long.
  {
    id: 'e9-gate', type: 'gate', x: 550, y: 3540, x2: 650, y2: 3540, px: 545, py: 3410, qx: 600, qy: 3615, plateR: 28,
    holdMs: 2500, moveMs: 220, plateMaxMs: 3000, treeX: 495, treeY: 3410, angle: 0, h: 130, fallMs: 260, lieMs: 1000, riseMs: 500,
  },
  // E10 Root patch: thorny roots pop up row by row on the round clock.
  {
    id: 'e10-roots', type: 'roots', x: 692, y: 3925, h: 140, periodMs: 2400, upMs: 900,
    patches: [[562, 3790, 46, 0], [638, 3790, 46, 0], [562, 3920, 46, -800], [638, 3920, 46, -800], [562, 4050, 46, -1600], [638, 4050, 46, -1600]],
  },
  // E11 The lying sign points into a dead end; the neck shuts behind you there.
  { id: 'e11-shut', type: 'closer', x: 740, y: 4280, x2: 800, y2: 4370, ax: 770, ay: 4440, bx: 770, by: 4190, h: 130, delayMs: 300, moveMs: 250, closedMs: 8000, triggerX: 900, triggerY: 4465, triggerRadius: 70 },
  // E12 The pistol: step on its trigger (just BEFORE its line of fire) and it
  // shoots a burst of bullets straight across the corridor. Keep walking and
  // you walk into them; step back, let it fire, then go while it reloads.
  { id: 'e12-pistol', ...pistolShot, x: 462, y: 4500, angle: 180, length: 150, h: 135, triggerX: 400, triggerY: 4435, triggerRadius: 45 },
  // The fake rest stop: sit down and its shade tree falls on you.
  { id: 'fake-rest', type: 'fakeRestStop', x: 615, y: 4790, ...restStopTreeDef, delayMs: 100, fallMs: 260, triggerRadius: 75, text: 'Rest stop 2' },

  // ---- Section 3: Almost there ----
  // E13 Log bridge: two on it at once and it rolls.
  { id: 'e13-bridge', type: 'logBridge', x: 400, y: 5250, length: 200, w: 22, wakeMs: 500, rollMs: 700, riverW: 420 },
  // E14 Hug the tree again: walk straight past the lone tree; swing wide (left) and a tree sprouts under you.
  { id: 'e14-decoy', type: 'decoy', x: 440, y: 5540, h: 130 },
  { id: 'e14-sprout', type: 'sprouter', x: 345, y: 5545, r: 34, h: 130, delayMs: 120, growMs: 160, triggerRadius: 36 },
  // E15 The cannon: the tree at the far end of the corridor gets shot down it at you.
  { id: 'e15-cannon', type: 'cannon', x: 1125, y: 5600, angle: 180, length: 760, speed: 600, r: 40, h: 130, delayMs: 300, growMs: 1100, triggerX: 560, triggerY: 5600, triggerRadius: 45 },
  // E16 The wanderer walks a loop round the room once you come in, and never stops (resetMs 0).
  { id: 'e16-walk', type: 'wanderer', resetMs: 0, x: 1000, y: 5830, path: [[1000, 5830], [1200, 5830], [1200, 5970], [1000, 5970]], speed: 110, r: 26, h: 140, delayMs: 400, triggerX: 1100, triggerY: 5770, triggerRadius: 60 },
  // E17 Double fall: two timed falls (like E3) across one room, out of step.
  // Go right after the first lands, wait in the middle, go right after the second lands.
  { id: 'e17-fall-a', type: 'fallingTree', x: 1012, y: 6370, angle: 0, h: 190, periodMs: 2400, fallMs: 300, lieMs: 900, riseMs: 500 },
  { id: 'e17-fall-b', type: 'fallingTree', x: 1188, y: 6540, angle: 180, h: 190, periodMs: 2400, offsetMs: 900, fallMs: 300, lieMs: 900, riseMs: 500 },
  // E18 Twin pistols in the narrow neck: bait one, pass it, wait in the gap, bait the next.
  { id: 'e18-pistol-a', ...pistolShot, x: 1035, y: 6840, angle: 0, length: 150, h: 130, triggerX: 1100, triggerY: 6775, triggerRadius: 45 },
  { id: 'e18-pistol-b', ...pistolShot, x: 1165, y: 7090, angle: 180, length: 150, h: 130, triggerX: 1100, triggerY: 7030, triggerRadius: 40 },
  // E19 The fake flag: the tree beside it slaps you when you reach for it.
  { id: 'e19-flag', type: 'fakeSummit', x: 1100, y: 7450, treeX: 1040, treeY: 7460, angle: 0, h: 170, delayMs: 150, fallMs: 240, triggerX: 1100, triggerY: 7430, triggerRadius: 60 },
];

// Practice: a harmless slammer, swinger, pistol and shooter.
const practiceTraps: TrapDef[] = [
  { id: 'p-slam', type: 'slammer', x: -1680, y: -420, angle: 0, h: 150, delayMs: 150, fallMs: 240, lieMs: 1000, riseMs: 500, triggerX: -1600, triggerY: -420, triggerRadius: 55, harmless: true },
  { id: 'p-swing', type: 'swinger', x: -1485, y: -260, rest: 90, sweep: 100, len: 150, h: 130, delayMs: 250, swingMs: 450, holdMs: 400, triggerX: -1600, triggerY: -290, triggerRadius: 45, harmless: true },
  { id: 'p-pistol', ...pistolShot, x: -1708, y: -165, angle: 0, length: 230, h: 130, triggerX: -1600, triggerY: -215, triggerRadius: 40, harmless: true },
  { id: 'p-shoot', type: 'shooter', x: -1400, y: 90, h: 130, range: 200, reactMs: 350, cooldownMs: 1700, speed: 420, acornR: 8, rocks: [[-1500, -20, 22]], harmless: true },
];

export const content = {
  title: 'The Hike',
  instructions: 'Get to the summit! But trees hate you. :)',

  // ---------------------------------------------------------- rules --
  // No round timer (the game runs untimed) and no lives: everyone respawns
  // as often as it takes. The hike ends when every online teammate is at
  // the top (the host's End now = time up gives the partial score).
  practiceMs: 0, // harmless practice at the start (0 = none, owner's choice 2026-12-27; was 20 s)
  roundMs: 240_000, // only when the round is timed (Lab only): the real climb
  respawnMs: 1_500, // dead this long, then back at your own last checkpoint
  awayDeadMs: 10_000, // phone locked / other app this long = not waited for at the end
  staleMs: 8_000, // no message from a teammate this long = not waited for at the end

  // Re-arming trees (slammer, swinger, roller, pancake, cannon, pistol) are
  // ready to go again this long after their move is over, so the next
  // teammate gets their own go.
  rearmMs: 750,
  // The other proximity trees (sprouter, closer, fake rest stop, fake flag)
  // are back to new this long after they went off.
  onceResetMs: 15_000,

  // Score (adds up to 100):
  //   climb = the team's average of how far up each hiker got (at the top = 1)
  //   score = climb x (topShare + fewDeaths x deaths factor)
  // deaths factor: 1 up to freeDeaths deaths per hiker (team average), then
  // less, 0 at maxDeaths. Generous: it is meant to make you rage.
  score: { topShare: 80, fewDeaths: 20, freeDeaths: 15, maxDeaths: 80 },

  // ---------------------------------------------------------- hiker --
  hikerSpeed: 170, // units per second at full joystick
  hikerRadius: 13,
  hikerColors: ['#ff5d73', '#3a9bff', '#ffd23f', '#b46bff', '#2ee6a8', '#ff8c42', '#3fe0ff', '#ff7ad9'],
  hikerIcons: ['🐻', '🦊', '🐸', '🐼', '🐧', '🦉', '🐢', '🐰'],
  sendEveryMs: 125, // position messages while moving (8 per second)
  heartbeatMs: 2_000, // "still here" message while standing still
  interpDelayMs: 180, // teammates are drawn this far in the past, so they glide

  // ---------------------------------------------------------- world --
  viewWidth: 380, // world units across the screen
  viewMinHeight: 560, // always show at least this much top to bottom
  wallHeight: 22, // how tall the cliff face along the far side of the path looks
  paths: { main, branches, practice: practicePath },
  summitRadius: 70, // this close to the last trail point = at the top
  restStops: [
    { x: 200, y: 2080, name: 'Rest stop 1' },
    { x: 400, y: 5060, name: 'Rest stop 2' },
  ],
  restStopTree, // where each rest stop's shade tree stands (see above)
  // Your own checkpoints: walk past one and that is where YOU come back after
  // dying (nobody else moves). The rest stops are checkpoints too. These are
  // the small flags in between; (x, y) = where you come back, a safe spot.
  checkpointFlags: [
    { x: 250, y: 1300 }, // before E4
    { x: 600, y: 3280 }, // before E9 (the gate)
    { x: 600, y: 4190 }, // before E11 (the lying sign)
    { x: 1100, y: 5700 }, // before E16 (the wanderer)
    { x: 1100, y: 6700 }, // before E18 (the twin pistols)
  ],
  checkpointRadius: 80, // this close to a flag = checkpoint reached
  sections: [
    { name: 'Nice walk', gpsLost: false },
    { name: 'GPS lost', gpsLost: true }, // the summit arrow spins uselessly
    { name: 'Almost there', gpsLost: false },
  ],
  // Signs. They lie. angle: where the arrow points (world degrees).
  signs: [
    { x: 650, y: 4300, text: 'REST STOP 2', angle: 20 },
    { x: -1520, y: -480, text: 'PRACTICE', angle: 90 },
  ],
  // The encounters, for the Lab's "Jump to" list (x, y = a safe spot just before it).
  encounters: [
    { name: 'E1 The first tree', x: 0, y: 80 },
    { name: 'E2 The decoy fork', x: 420, y: 450 },
    { name: 'E3 Timed fall', x: 460, y: 880 },
    { name: "E4 Don't swing wide", x: 250, y: 1300 },
    { name: 'E5 The swinger', x: 200, y: 1580 },
    { name: 'E6 The shooter lane', x: 200, y: 2160 },
    { name: 'E7 Hug the tree', x: 300, y: 2790 },
    { name: 'E8 The roller', x: 545, y: 2852 },
    { name: 'E9 The gate', x: 600, y: 3280 },
    { name: 'E10 Root patch', x: 600, y: 3700 },
    { name: 'E11 The lying sign', x: 600, y: 4190 },
    { name: 'E12 The pistol', x: 405, y: 4362 },
    { name: 'Fake rest stop', x: 400, y: 4650 },
    { name: 'E13 Log bridge', x: 400, y: 5180 },
    { name: 'E14 Hug the tree again', x: 400, y: 5478 },
    { name: 'E15 The cannon', x: 400, y: 5530 },
    { name: 'E16 The wanderer', x: 1100, y: 5700 },
    { name: 'E17 Double fall', x: 1100, y: 6200 },
    { name: 'E18 Twin pistols', x: 1100, y: 6700 },
    { name: 'E19 The fake flag', x: 1100, y: 7205 },
  ],
  traps,
  practiceTraps,
  // Decoration (never blocks): grid step, how far from the path, how much of it.
  decor: { spacing: 46, depth: 420, plateau: 0.55, pathEdge: 0.35 },

  colors: {
    plateau: '#b4e27a', // the raised grass everywhere off the path (lighter)
    plateauDark: '#9fd264',
    rim: '#5d8d3a', // thin dark edge round the path
    floor: '#8acb5c', // the sunken path's grass
    floorDark: '#77b84b',
    floorShadow: '#679f43', // shade at the foot of the cliff
    cliff: '#f0d197', // the cliff face
    cliffDark: '#d6a466',
    stone: '#d9dad2', // stone slabs down the middle of the path
    stoneEdge: '#a9aba1',
    ink: '#263319', // outlines
    rock: '#bcc0bb',
    rockLight: '#e8ebe7',
    rockDark: '#8e938d',
    bush: '#3f9f4f',
    bushLight: '#74c873',
    tuft: '#5aa83e',
    tuftLight: '#7cc456',
    flowers: ['#ff8fb8', '#ffffff', '#ffc2dc', '#fff3a6'],
    wood: '#b07a42', // log seats, campfire sticks
    logDark: '#7a5028', // bark lines
    logEnd: '#e8c48a', // the cut end of a log
    stopFlag: '#3a86ff', // rest stop flag once reached
    summitFlag: '#ef3b3b',
    water: '#4fb6f0',
    waterLight: '#c4ecff',
    grave: '#a0a4a8',
    fog: 'rgba(40, 70, 20, 0.16)', // soft vignette at the screen edges
    tree: {
      light: '#e2fa86',
      mid: '#a5e04b',
      dark: '#66b83a',
      outline: '#2f5a22',
      trunk: '#9a6236',
      trunkDark: '#74482a',
      shadow: 'rgba(30, 60, 20, 0.25)',
    },
  },

  // ----------------------------------------------------------- text --
  text: {
    sectionLabel: 'Section', // "Section 2: GPS lost"
    deathsLabel: 'deaths', // "💀 12 deaths"
    topLabel: 'at the top', // "1/4 at the top"
    practiceTitle: 'Practice!',
    practiceHint: 'Nothing here can really hurt you. Out there, anything can.',
    practiceOpensIn: 'Trail opens in', // + seconds
    practiceSign: 'PRACTICE',
    thumbHint: 'Put your thumb anywhere to walk',
    go: 'Go. Trust no tree.',
    youLabel: 'you',
    summitLabel: 'Summit',
    deathText: {
      squash: 'Flattened.',
      launch: 'Yeeted.',
      bush: 'Gone.',
      fall: 'Down the hole.',
      eaten: 'Eaten.',
      restTree: 'The rest stop tree fell on you. That rest stop was fake!',
      bonk: 'Bonked by a walking tree.',
      shot: 'Hit by an acorn.',
      yank: 'Yanked.',
      whack: 'Whacked by a branch.',
      roll: 'Rolled flat by a log.',
      spike: 'Poked by roots.',
      splash: 'Splash!',
      sky: 'A tree fell out of the sky.',
      bang: 'Pew pew! That tree had a pistol.',
      cannon: 'Hit by a flying tree.',
      pancake: 'Pancaked.',
      away: 'You wandered off (phone away).',
      stall: 'A tree got bored of waiting.', // (not used any more)
      practice: 'That would have hurt. Try again.',
    } as Record<string, string>,
    watching: 'Watching', // "Watching Sam"
    spectating: '👀 You are at the top, watching your team',
    nobodyLeft: 'Waiting for your team…',
    otherTeam: 'Other team',
    myTeam: 'Back to my team',
    respawnIn: 'Back at your checkpoint in', // + seconds
    checkpoint: '🚩 Checkpoint! You come back here now.',
    topYou: 'Summit! 🎉',
    finished: 'Done!',
    timeUp: 'Time is up!',
    wouldDie: 'Would have died (cannot-die mode)',
    resultSummit: 'Summit! {tops}/{size} made it, {deaths} deaths',
    resultPartial: 'Got {pct}% of the way up, {tops}/{size} at the top, {deaths} deaths',
    progressNote: '{tops}/{size} at the top · 💀 {deaths}',
  },
};

export type HikeContent = typeof content;
