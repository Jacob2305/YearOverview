# Round 10: The Hike (the trees hate you)

A co-op rage game on a bright, sunny hillside. The whole team walks one
forced path up the hill, each on their own phone, with one joystick. The
path is sunk into a grass plateau (you cannot climb out), and every so often
there is **one innocent-looking tree** that is a little puzzle to get past.
There is no background forest: every tree you see is a trap or a harmless
decoy, and they all use the same cute low-poly shapes. **There are no
tells**: nothing shakes, glows or warns. One hit kills; a little grave stays
where you died (every grave of the team stays), and that is the only hint.

**Infinite respawns, each on your own.** When you die you come back
`respawnMs` (1.5 s) later at **your own** last checkpoint: the start, a small
🚩 checkpoint flag (`checkpointFlags`, 5 of them) or a rest stop (2) that
*you* walked past. Nobody else is moved; there are no tries, no team wipes
and no team restarts.

**No round timer** (the game passes `untimed`): after a 20 s harmless
practice the hike lasts until **every online teammate is at the top** (a
teammate who is offline, silent for `staleMs` or away for `awayDeadMs` is not
waited for). Hikers at the top stop and **spectate** the ones still climbing
("👀 You are at the top, watching your team", ◀ ▶ / swipe, or another team).
Then the core lets the leader take the team back to the map. If the host
presses End now (time up) the team gets its partial score. In a timed game
(`untimed` off, Lab only) the clock shows and practice is scaled to the round
length.

Every phone runs `Game` (`everyonePlays: true`) and gets a `net` (RoundNet).
Only the reporter phone's `onProgress`/`onFinish` count, but every phone works
the score out from team-wide data, so any phone can take over. No sound.

## Where to change things
- **`content.ts`**: everything tunable. Timings (`respawnMs`, `rearmMs`,
  `onceResetMs`), speeds, the trail, the rest stops (and where their shade
  tree stands, `restStopTree`), the checkpoint flags (`checkpointFlags`:
  put each on a safe spot, it is where you come back), sections, lying
  signs, **every trap** (position, timing, params), decoration amounts,
  colours, the score, and all text.
- **The trail** is a chain of points `[x, y, halfWidth]` (`main`), plus
  `branches` (the forks, dead ends and the fake pockets) and a separate
  practice area. Hikers can walk anywhere within halfWidth of the chain.
  Wide points are rooms, narrow ones corridors. Tick "Zoomed-out map" in the
  Lab to see the layout.
- **Add a trap type**: copy a file in `traps/` (e.g. `slammer.ts`), change it,
  and add one line to `traps/index.ts`. Then place it in `content.ts`.
- Trap ids: letters, digits and `-`, and never ending in `-<number>` (that
  ending is used for the cycles of re-arming traps).
- **`rearmMs`** in content.ts (0.75 s) is how long every re-arming tree rests
  after its move before it can go again. One number for all of them.
- Trees that fall straight up or down the screen are hard to see in this
  view: make trees fall left or right (angle 0 or 180).
- If you move a trap, run `npm test`: `hike.test.ts` walks a hiker through
  every encounter with the trick (and the naive way), so it tells you if a
  change made something impossible. Its routes may need updating too.

## The level (19 encounters, 3 sections, 2 rest stops)
| # | encounter | trap(s) |
|---|---|---|
| | **Section 1: Nice walk** | |
| E1 | The first tree, beside a bend | `slammer` |
| E2 | The decoy fork: left has a tree, right is empty | `decoy` (left), `sprouter` (right) |
| E3 | Timed fall in a corridor | `fallingTree` |
| E4 | Don't swing wide: a lone tree just left of the way through a room | `pancake` |
| E5 | Narrow corridor with a tree beside it | `swinger` |
| | 🚩 checkpoint before E4 | |
| | **Rest stop 1** (checkpoint) | |
| | **Section 2: GPS lost** (compass spins) | |
| E6 | Long lane, tree at the end, boulders for cover | `shooter` |
| E7 | Hug the tree: a lone tree in a small room, another just off the path below | `decoy` + `slammer` (triggered from the wide side) |
| E8 | A short staircase | `roller` (+ a `decoy` at the top) |
| | 🚩 checkpoint before E9 | |
| E9 | A wooden gate with two pressure plates | `gate` |
| E10 | Root patches beside a tree | `roots` |
| | 🚩 checkpoint before E11 | |
| E11 | A fork with a "REST STOP 2" sign pointing into a dead end | `closer` |
| E12 | A corridor with a tree beside it | `pistol` (shoots across the corridor) |
| | A rest stop in a pocket to the right | `fakeRestStop` |
| | **Rest stop 2** (just past the fake one, checkpoint) | |
| | **Section 3: Almost there** | |
| E13 | A log over a stream | `logBridge` |
| E14 | Hug the tree again: a lone tree just right of the way | `decoy` + `sprouter` (on the wide side) |
| E15 | A long corridor with a tree at the far end | `cannon` |
| | 🚩 checkpoint before E16 | |
| E16 | An open room with one tree | `wanderer` |
| E17 | A room with a tree low on the left and one high on the right | 2 × `fallingTree`, out of step |
| | 🚩 checkpoint before E18 | |
| E18 | A narrow neck with a tree on each side | 2 × `pistol` |
| E19 | A red flag straight ahead, tree beside it | `fakeSummit`; the real flag is up the little side path to the right |

(`dominoes`, `pit` and `skyfall` still exist as trap types but are not used in this level.)

## How to beat each trap (the answers, do not tell the players)
Kinds of clock:
- **Round clock traps** (`fallingTree`, `roots`, `skyfall`, and a `cannon`
  given `periodMs`) repeat forever on the round clock
  (`net.roundElapsedMs()`), whether anyone is near or not. Stand back, watch
  the rhythm, go in the gap.
- **Once traps** (`sprouter`, `closer`, `fakeRestStop`, `fakeSummit`,
  `dominoes`) go off when anyone on the team walks into their invisible
  trigger circle, stay set off (the whole team sees it, from the shared start
  time), and are back to new **`onceResetMs` (15 s)** later, so the next
  hiker falls for them too. A trap can set its own `resetMs`; the `wanderer`
  has `resetMs: 0`: once it starts walking it walks forever.
- **Re-arming traps** (`slammer`, `swinger`, `roller`, `pancake`, `cannon`, `pistol`) go
  off when someone walks in, play their move, and are ready again
  **`rearmMs` (0.75 s, in content.ts)** after the move is over, so the next
  teammate gets their own go. Each go is a shared key `t-<a>-<trap>-<k>`.
  Because the re-arm is short, once you start walking through, keep going:
  the trigger circles are small so you are out of them before it is ready.
- `shooter`, `gate`, `logBridge` and `pit` are worked out on each
  phone from what it sees (a shooter only aims at that phone's own
  hiker, so every teammate has to bait it for themselves).

Standing trap trees, decoys, a sprouted tree, a shut gate, the shut neck and
the shooter's boulders **block you like walls**. A fallen tree you can walk
over. Trees that fell from the sky do not block.

| trap | what happens | how to beat it |
|---|---|---|
| `slammer` (E1) | The tree slams flat across the path a moment after you come near, lies there 1.5 s, stands back up, and is ready again 0.75 s later. | Creep up slowly (or step in and straight back) so it falls in front of you, then walk over it while it lies there. Running in at full speed gets you flattened. |
| `decoy` (E2, E7, E8, E14) | Nothing. Ever. | Walk round it (it blocks you). |
| `sprouter` (E2, E14) | Empty ground: a tree bursts out of the ground under you, then blocks that spot until it resets (15 s). | E2: take the fork with the visible tree. E14: do not swing wide (left) round the lone tree; walk straight past it. |
| `fallingTree` (E3) | Falls across the corridor every `periodMs`, lies there, stands back up. Only the landing hurts. | Watch the rhythm; walk right after it lands (it lies down for `lieMs`). |
| `pancake` (E4) | Walking straight past the lone tree is fine. Swing wide round it (to the right) and it hops over and flattens itself on you, lies flat a moment, hops home, re-arms. | Do not give it a wide berth: walk right past it. |
| `swinger` (E5) | A branch sweeps across the corridor, waits, sweeps back (two hits), then re-arms. | Step into the corridor's start and straight back out, wait for BOTH swings (about 1.5 s), then walk straight through without stopping. |
| `shooter` (E6) | When the tree can see you (in its lane, in range, no boulder between) it fires an acorn `reactMs` later at where you are then. The acorn flies straight, is stopped by boulders, and only reaches as far as `range`. Then it reloads (`cooldownMs`). | Hop from boulder to boulder: peek out to bait a shot, duck back behind the rock (the acorn hits the rock), and move during the reload. Never walk straight at it. |
| slammer from the side (E7) | The lone tree does nothing. Swing wide round it (along the bottom of the room) and the tree just off the path there falls across that side. | Walk right past the lone tree. |
| `roller` (E8) | Step onto the bottom of the stairs and, after `delayMs`, a log rolls down the whole staircase. Re-arms 0.75 s after it has gone. | Step on, step straight back down off the stairs, and the moment the log has passed, climb (you have about half a second to get going). |
| `gate` (E9) | The gate is open while anyone stands on a plate, and for `holdMs` (2.5 s) after. It slams shut on anyone in the gateway. The tree by the first plate slaps it if someone stands there `plateMaxMs` (3 s). | One hiker holds the first plate (less than 3 s!) while the others run through; the last one steps off and runs (2.5 s is plenty), or a teammate stands on the second plate past the gate. Alone: step on, step off, run. |
| `roots` (E10) | Three rows of root patches; each row shoots thorns up for `upMs`, one row after another. | Follow right behind the wave: cross a row just after it sinks, wait in the gap between rows. |
| `closer` (E11) | The sign's "REST STOP 2" dead end: two trees shut the neck behind you for `closedMs` (8 s), crushing anyone in it. | Do not follow the sign; take the other way. |
| `pistol` (E12, E18) | Its trigger circle is on the path just BEFORE its line of fire (the line straight across the path through the tree). Step on it and a pistol pops out and shoots a burst of bullets straight across the path: first bullet 0.3 s after (`aimMs`), one every 0.1 s for 0.6 s (`burstMs`, `gapMs`), fast (`speed` 900). Anyone a bullet touches is hit, so walking straight on walks you into the burst. Then it slides back in and is ready again 0.75 s later (shared, re-arming: a teammate who walks on later gets a new burst). | Step onto the trigger, step straight back (just a little), let the burst fly past in front of you, then walk through right away (about 1 s before it is ready again; wait too long and it shoots again). E18: do the first one, stop in the safe gap between them, then do the second. |
| `fakeRestStop` | A rest stop in a side pocket, drawn exactly like the real ones (log seats round a campfire, a big rock, a flag and a shade tree). Walk up to the seats and the shade tree falls flat across the whole rest stop and squashes you. It stays lying there until it resets (15 s), and the death text says "The rest stop tree fell on you. That rest stop was fake!" | Walk past; the real Rest stop 2 is just ahead. |
| `logBridge` (E13) | With 2+ hikers on the log for `wakeMs` it rolls and drops them in the stream. | Cross one at a time. |
| `cannon` (E15) | Walk a little way into the corridor and the tree at the far end gets shot down it at you, crown first. A new one grows back, then it re-arms. You cannot outrun it. | Step into the corridor, step straight back out of its line (back down into the room below), let it fly past, then run down the corridor while the new tree is growing. Go together: someone setting it off again behind you sends one at you. |
| `wanderer` (E16) | The tree pulls up its roots and waddles round a fixed rectangle in the room, forever. Touching it bonks you. | Wait at the entrance, watch the loop, and slip through the middle when it is on the far side. |
| 2 × `fallingTree` (E17) | Like E3, twice: the lower tree falls left to right across the room, the upper one right to left, 0.9 s out of step. Only the landing hurts. Walking straight through right after the first lands gets you squashed by the second. | Go right after the lower one lands, wait in the middle of the room, go right after the upper one lands. |
| `skyfall` | (Not used.) Trees drop out of the sky in a pattern (e.g. a checkerboard), one beat at a time. | Step into the square that was just hit. |
| `fakeSummit` (E19) | The obvious red flag straight ahead; the tree beside it slaps down across it when you reach for it. | Ignore it; take the little path up to the right to the real flag. |
| `dominoes` | (Not used.) A row of trees topples one after another. | Run ahead, or wait for the whole row. |
| `pit` | (Not used.) An invisible hole in the path. | Remember the graves. |

In section 2 ("GPS lost") the compass spins uselessly; elsewhere it points at
the summit as the crow flies (not along the path, so it does not give the
forks away). The "REST STOP 2" sign lies.

With perfect knowledge the whole climb takes about 2 minutes; a new team
dies a lot, which is the point (it is meant to be rage bait).

## Files
| file | what |
|---|---|
| `index.ts` | round definition (Game and Lab load lazily) |
| `content.ts` | all settings, the level, and text |
| `Game.tsx` | sets up canvas, loop, joystick; React only draws overlays |
| `sim.ts` | the rules for one phone: moving, blocking, traps, death, respawn at my own checkpoint, summit, score |
| `sync.ts` | the RoundNet messages (states + shared keys), gliding teammates |
| `world.ts` | the trail (chain of capsules: walk area, distance along it), decoration, placed traps |
| `draw.ts` | draws one frame (only what is on screen) |
| `spectate.ts` | watching from the top, switching teams |
| `bots.ts`, `Lab.tsx` | dev test page `/dev/round/hike` |
| `hike.test.ts` | walks through every encounter (trick works, naive way dies) |
| `engine/` | loop (fixed 60 Hz step), camera, floating joystick (appears where the thumb first lands, anywhere on screen, and stays anchored there until that finger lifts), trail collision + pushing out of blockers |
| `traps/` | one file per trap type + `index.ts` registry + `types.ts` |
| `render/` | trees (one shared set of 3 shapes), hikers, ground/path/cliffs/decor/rest stops (log seats)/signs/flag |

Files in subfolders only import from their own subfolder, so the root files
plug them together.

## How the phones stay in sync
- My hiker moves instantly. I send `[stage, deaths, x, y, flags, seq]`
  (stage 0 = practice, 1 = the climb) about 8 times a second while moving,
  once when I stop, and a heartbeat every 2 s. Teammates are drawn 180 ms in
  the past and glide between messages (not across a respawn).
- Trees never send positions. Team events are written once (`setOnce`, first
  phone wins) with a time on the round clock (`net.roundElapsedMs()`, which
  freezes while the host pauses): `t-1-<trap>-<k>` the k-th go of a trap
  (when its go is over and `rearmMs` has passed, or a once trap has reset,
  the next hiker to walk in writes k+1; if two phones write the same k, the
  first wins and the other snaps to its time). Traps are shared by the whole
  team wherever everyone is: a go only matters to hikers near that trap, and
  every phone only runs the traps near its own hiker. Also
  `d-1-<n>-<player>` that player's n-th death (+ grave spot),
  `c-<k>-<player>` that player reached checkpoint k (their own respawn spot,
  kept over a reload), `summit`, `top-<player>`, `f-<player>-<k>` how far
  up each player got (k/20, for the score). Every phone plays the same trap
  animation from the shared time.
- Each phone decides only its own death and its own respawn.

## Score (0-100)
`climb` = the team's average of how far up each hiker got (at the top = 1;
online hikers and anyone at the top count). Score = `climb` × (80 + 20 × a
deaths factor). Deaths factor: 1 up to `freeDeaths` (15) deaths per hiker
(team average), then less, 0 at `maxDeaths` (80). Time never counts.
Perfect = 100: everyone at the top with at most 15 deaths each. On time up
(host End now) the same formula gives the partial score.

## Dev
`/dev/round/hike` opens the Lab: 0-7 bots, a second team of 3 bots to
spectate, lag and dropped-message sliders, start at any section, **jump to
any encounter** (optionally with your bots), cannot-die, hitboxes and trigger
circles (blockers in white; a shooter's range turns green while
reloading; gate line green when open; sky fall squares show their beat
number and turn red as they land; a pistol's line of fire is a red band), FPS counter, zoomed-out map, kill me / kill team
/ back to my checkpoint, a disconnected-bot toggle, Untimed (on by default, like the
real game; off = timed, with a round length), Time up (= host End now). Bots follow the
main path, step round trees, use the gate plate, and die on traps like new
players. `/dev/round/hike?generic=1` runs the plain harness (solo, no `net`).
