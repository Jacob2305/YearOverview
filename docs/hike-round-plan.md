# Round plan: The Hike, revamped ("the trees hate you" style)

The owner wants the Hike round rebuilt so it plays like the rage game *Trees Hate You*: a **forced path**, and every so often **one innocent-looking tree** that is a small puzzle to get past. Examples: bait its move and step back, find another way around, or wait for its timing. Today there are far too many trees, and they are dark, jagged and look evil, so the trap trees are neither special nor innocent. Keep everything multiplayer (everyone plays, the same net/sync design).

Use the genre and mechanics only. Do NOT copy that game's art, characters, name or levels. All art is original (canvas shapes), as everywhere in this project.

## What changes

### 1. Look: a bright, cheerful, sunny hillside (3/4 top-down view)
- **No background forest.** Trees appear ONLY as gameplay: trap trees plus a few harmless "decoy" trees. The whole hike has about 15-25 trees, not hundreds. Every tree you see is a question: "is this one going to get me?"
- **Trees look innocent and cute:** chubby, bright lime-green, faceted low-poly pines (2-3 stacked tiers with a lighter facet and a darker facet, a short brown trunk, a soft oval shadow). Add one round "puffy" variant. Trap trees and decoy trees use exactly the same sprites (still **no tells**: no shaking, no faces, no glow).
- **The path is sunk into a grassy plateau.** The walkable area is lower ground (grass, with a **grey stone-slab path** down the middle). Everything outside it is a raised grass plateau, drawn lighter. Where the plateau meets the path, its **tan/sandy rock cliff face** shows (at least on the edge facing the camera). That makes the walls obvious and forces you along the path. Simple trick: draw the walkable capsules shifted down by the wall height in cliff tan, then draw the walkable ground on top.
- **Decor that is NOT trees:** grass tufts (spiky clumps), grey rounded boulders, little bushes (round blobs, clearly not trees), a few pink and white flowers. They sit mostly on the plateau and along the path edges. Decor never blocks you; only the path edges do.
- **Goal:** a red flag on a pole at the top (and a fake one before it, see below). Campsites are a small tent + campfire + blue checkpoint flag.
- Hikers: keep the coloured circles with animal emoji, restyled to read well on bright grass (dark outline, small shadow). Graves stay (a small grey stone).
- Palette goes from dark to daylight: grass greens, warm tan cliffs, grey stone. Keep contrast high for phones in a bright room.

### 2. Level: a chain of "encounters" joined by forced corridors
The trail is still a chain of capsules (`[x, y, halfWidth]` + branches), so collision, progress, campsites and sync keep working. Now it is built as **rooms joined by narrow corridors**. Each room holds **one tree puzzle**. Between puzzles there are short, calm corridors (no trap), so a team can breathe, regroup and talk. There are fewer, more deliberate traps than now.

Suggested run (about 14 encounters, 3 sections, 2 campsites; the subagent lays out exact coordinates):

**Section 1: Nice walk** (teaches the idea)
1. **The first tree:** one tree beside a bend. It slams across the path when you come near. *Bait it, step back, walk over it.*
2. **The decoy fork:** two short forks. The left one has a visible tree (harmless decoy); the right one is empty and inviting, and a **sprouter** pops a tree out of the ground under you there (it then stays, blocking that fork for the try). *Lesson: the visible tree is not always the danger.*
3. **Timed fall:** a tree in a corridor falls across it on a steady rhythm (round clock). *Watch, then go.*
4. **Nothing happens:** a lone tree right in the middle of the path that is harmless. Pure paranoia.
5. **The swinger:** a narrow corridor with a tree beside it. When you get near, it swings a branch across the corridor, then swings back a moment later (two hits). It re-arms after a few seconds. *Bait it, wait for BOTH swings, then go.*
- **Camp 1**

**Section 2: GPS lost** (the compass spins, a sign lies)
6. **The shooter lane:** a long straight lane, and a tree at the end that fires visible acorns down it. Boulders along the lane give cover. *Show yourself to bait a shot, duck behind a rock, move during the reload.*
7. **The roller:** a short uphill ramp/staircase. Stepping onto it sends a big log rolling down after a short delay. *Start up, turn back, let it pass, then climb.* It re-arms.
8. **The gate (co-op):** a wooden gate across the corridor. It is open while any hiker stands on a pressure plate before it, and for `gateHoldMs` (about 2.5 s) after they step off, so a solo player can still run through. A tree beside the plate slams when someone has stood on it for too long. A second plate past the gate holds it open for the last teammate.
9. **Root patch:** roots/thorns pop out of patches of ground on a timer (round clock), the roots of a tree next to them. *Watch the pattern.*
10. **The lying sign:** a fork with a sign pointing "CAMP 2" into a dead end; a **closer** shuts behind you there. The real way is the other fork.
- A **fake campsite** (it eats you), then the real **Camp 2**

**Section 3: Almost there**
11. **Log bridge:** two or more hikers on it at once and it rolls. *One at a time.*
12. **Dominoes:** a row of trees along a corridor topples one after another. *Run ahead together, or wait for the whole row.*
13. **The wanderer:** in an open room a tree uproots when the team arrives and walks a fixed loop (round clock, the same on every phone). *Read its loop and slip around it.*
14. **Twin shooters:** a narrow neck with two shooters. *Bait one, pass it, bait the next.*
15. **The fake flag:** a red flag at the end, and a tree beside it slaps you when you reach for it. The real flag is just past it, up a small side path.

### 3. Trap types
Keep, restyle and retune: `slammer`, `fallingTree`, `dominoes`, `logBridge`, `closer`, `pit` (at most 1-2, e.g. an obvious shortcut corner), `fakeCampsite`, `fakeSummit` (it becomes the fake flag).
Rework `gunner` into **`shooter`**: a visible acorn travels along a lane at a fixed speed. The hiker dies if the acorn touches them, so you can see it and dodge it. The shooter fires `reactMs` after a hiker enters its lane, then reloads. It can stay per-phone (as the gunner is now) if team sync is too complex.
Drop `flyingTree` (or keep one at most).
New (one file each in `traps/` + one line in `traps/index.ts`):
- `decoy`: just a tree. Does nothing.
- `sprouter`: invisible until triggered, then a tree bursts out of the ground (kills anyone in its circle, then stays as a solid blocker for the try).
- `swinger`: a branch arm sweeps an arc across the path, swings back, then re-arms after `resetMs`.
- `roller`: when triggered, a log rolls down a lane after a delay; re-arms.
- `gate` + plate: open while any living hiker on the team (from teammate states) is on the plate, plus `gateHoldMs`.
- `roots`: timed spike patches on the round clock.
- `wanderer`: a tree that, once triggered, walks a fixed loop of points on the clock measured from its trigger time.

**Re-arming proximity traps** (swinger, roller, shooter if team-shared): extend the `t-<attempt>-<trap>` setOnce key with a cycle number (`t-<attempt>-<trap>-<k>`). When the cycle has ended, the next trigger writes `k+1`. Every phone still plays the same animation from the shared time.

Solid trees: a standing trap tree (and a fallen trunk that blocks, a sprouted tree, a closed gate) should **block movement** like a wall, so "get around the tree" is a real puzzle. Fallen slammers you can walk over (as now).

### 4. Keep as it is
Net/sync design (`sync.ts`), graves, team restart at the last campsite, campsite revive, spectating, anti-stall, practice area (now showing a harmless slammer, swinger and shooter), score formula, `onProgress` note, time budget (`playMs` 260 s = 20 s practice + 4 min), Lab and bots (update the bots to the new level), the README "how to beat each trap" answer table (rewritten for the new traps). Everything tunable stays in `content.ts`. Text ≥16px, tap targets ≥48px, joystick only, `muted` respected (the round has no sound).

### 5. Done when
- `npm test` passes (including `src/rounds/isolation.test.ts`), plus `npx tsc -b` / `npm run build`.
- `/dev/round/hike` Lab loads in a phone-sized headless browser with no console errors: the bright look shows, trees are few, each encounter can be passed when you know the trick (check with the Lab's cannot-die + hitboxes), and bots run without errors.
- README updated, and the round's row in the root `CLAUDE.md` updated.

## Playtest round 2 (owner feedback, 2026-12-25)
What the owner asked for after the first playtest, and what changed:
- **Trees that punish going around them for no reason.** Three "hug the tree" spots: E4 (new `pancake` trap: the lone tree hops onto the wide side and flattens itself there), E7 (a lone decoy; a slammer just off the path below falls across the wide side, triggered from there) and E14 (a lone decoy; an invisible `sprouter` on the wide side). Walking straight past the tree, close by, is always safe.
- **More bait-and-retreat, especially at the end.** New `pistol` (E12, twin pistols at E18: a pistol pops out when you are in range and fires 0.85 s later; step back out of range in time, then pass while it reloads) and new `cannon` (E15: the tree at the far end of a corridor is shot down it at you; step in, step back out of its line, let it fly, then go while a new one grows). The dominoes ("that line of trees", old E12) are gone from the level (the trap type still exists).
- **Faster re-arm for multiplayer.** One number, `rearmMs: 750` in `content.ts`: every re-arming tree is ready again 0.75 s after its move ends. Trap types now give `goMs` (the length of the move) and the world adds `rearmMs`. The slammer now re-arms too (lies 1.5 s, stands up, re-arms); so do the new pancake, cannon and pistol. Trigger circles of the swinger and roller were made smaller so a hiker who walks through right after a go is out of the circle before it is ready again. Spectators now see re-arming traps animate (they used the wrong key before).
- **Trees falling from the sky on a pattern.** New `skyfall` (E17): the pattern is written as text rows in `content.ts` (digits = beat, `.` = never), here a checkerboard every second, with a faint growing shadow before each landing.
- **Level:** now 19 encounters. Section 2 gained E7 and E12, section 3 gained E14, E15 (replacing dominoes), E17 and E18 (twin pistols replacing the twin shooters); the end of the trail moved 660 units further up to make room for the sky fall room. The practice area has a harmless pistol. Every window was checked in `hike.test.ts` scans to be at least ~0.5 s at full speed.

