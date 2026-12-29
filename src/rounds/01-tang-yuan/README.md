# Round 1: Tang Yuan Kitchen

A co-op cooking round. The whole team shares one small kitchen, live, each
player on their own phone. Orders come in often; players knead dough, mash
beans, add a filling, cook it, plate it and serve it before Auntie gives up, and
wash the dirty plates that come back (there are only a few). No sound: every warning
is visual (flashing tickets, flashing/shaking cookers, shaking cook, hint toast).

**How to cook:**
1. Take dough, put it on a **kneading board** (K), tap 🔨 **Knead** (stay until done).
   Leave it there.
2. Red bean only: take **raw red beans** (B), put them on a **cutting board** (M),
   tap 🥄 **Mash**. Progress is kept if you walk away, like kneading.
3. Put the filling on the kneaded dough: hold **sesame** or **mashed red bean**
   and tap the dough (on a board or counter). Or hold the dough and tap the
   filling on a counter. Both fillings = the "Both" order.
4. Put the filled dough in a **cooker** (P). It cooks by itself; wait for the ✓.
5. Take an empty **plate** from the plate stack (L), tap the cooker with it to
   take the tang yuan out, **serve** it at the window (Auntie, O).
6. **Wash up**: the served plate comes back **dirty** on the dirty-plate spot (R)
   after `dirtyReturnMs` (5 s). Take it (empty hands), put it in the **sink** (W),
   tap 🧽 **Wash** (2.5 s, stay until done; progress is kept like kneading). The clean
   plate goes straight back onto the plate stack.

**Rules:**
- **Empty hands for storage.** Crates (dough, red beans, sesame) and the plate
  stack only give to empty hands: "Hands full! Put that down first." (Putting a
  fresh thing back where it came from is fine.)
- **Raw beans go onto nothing**: not onto dough, not into a cooker ("Mash the
  beans on a cutting board first"). They can sit on a counter or board, or be trashed.
- **A cooker only gives to a plate**: empty hands (or anything else) get
  "Hold an empty plate to take it out". 
- **Plain dough** (kneaded, no filling) can be cooked, but the plain dumpling
  matches no order: "No filling! Nobody ordered that." Trash it.
- **Burnt** (left too long in the cooker, `readyMs` after the ✓): the food is thrown
  away by itself ("💨 Burnt!"), nothing else is lost and the cooker can be used
  again at once (owner 2026-12-28).
- **Trash** throws the food away but you **keep the plate** (ready for the next
  cooker, or put it back on the stack). Plates themselves can't be trashed
  ("Don't throw plates away!").
- **Only 4 plates** (`plates`). The plate stack shows a number badge (red at 0:
  "No clean plates! Wash the dirty ones"); the dirty-plate spot shows how many
  wait. A dirty plate can't go in a cooker, take food out, or go on the stack
  ("Wash it at the sink first"); only dirty plates go in the sink.

**Round timing** (`playMs` 255 s in `game.config.ts` = `tutorialMs` + `kitchenMs`):
- Up to 75 s **tutorial** on each phone: ONE how-to screen, a picture strip
  (1 knead the dough → 2 mash the red beans → 3 add sesame, beans or both → 4 cook it
  → 5 grab a plate and serve! → 6 wash the dirty plates → 7 keep serving orders!) with a few words
  each and 3 control chips (Move / Grab / Knead-Mash-Wash), then "Try it!" opens a
  **practice kitchen** (small map with every station, only on this phone, no
  score) where a red arrow and a step bar (1 Knead → 2 Fill → 3 Cook → 4 Serve →
  5 Wash) guide the player through one tang yuan with sesame AND mashed red bean, including grabbing a
  plate, taking it out of the cooker with the plate, then washing the plate that
  comes back (1.5 s in practice). "Skip practice" is on the how-to and at the top
  of the practice. Then "Waiting for your team…".
- When every connected teammate is ready (practised or skipped), the kitchen
  opens after a 3 s countdown. Otherwise it opens when the 75 s are up.
- 3 minutes of shared kitchen. A phone that joins or reloads after the
  opening goes straight to the kitchen; one that reloads after tapping ready
  goes back to the waiting card.

**Tune everything in `content.ts`**: the map (editable text), the practice map,
spawn points, all times, plates and wash/return times, order pacing and time
limits, points, tip, penalty, star targets per team size, speed, colours/icons,
every word on screen (how-to captions, practice steps) and Auntie's lines.

## Orders
- A new order every 13 s at the start, speeding up to every 9 s (`orders.gapStartMs/gapEndMs`),
  at most 4 open (`maxOpen`). If none are open, a new one comes at once.
- Time limit depends on difficulty (`orders.lifeMs`): sesame 50 s, red bean 60 s
  (needs mashing), both 80 s. Points: 20 / 25 / 40, plus a tip of up to 10 for fast service.
  A missed order costs 5 (score never below 0).
- All teams get the same planned recipe sequence from the round seed.

## Controls
- Joystick: always visible in the "Move here" box at the bottom left (bottom right
  after ⇄ Swap sides). Only touches inside that box move the cook; the base stays
  where the thumb first landed until it lifts, like the Hike (owner 2026-12-28). Keyboard in the Lab: arrows/WASD, Space = Grab, E = Knead/Mash.
- **Grab** (✋): take, put down, add a filling, cook, take out, serve, trash.
  The button shows what it will do ("Take dough", "Add sesame", "Serve").
- **Knead** (🔨) / **Mash** (🥄) / **Wash** (🧽), the same button: tap once; it keeps
  going while you stay. Walking away pauses it and the progress stays on the
  dough/beans/plate, so anyone can finish.
- ⇄ swaps sides for left-handed players (remembered on the phone).

## Files
```
index.ts          round definition (everyonePlays, lazy Game, dev-only lazy Lab, ResultView)
content.ts        everything you might tune
Game.tsx          the round: tutorial steps → waiting → kitchen; score, progress, end
Tutorial.tsx      one-screen picture how-to, practice kitchen, waiting card
KitchenScreen.tsx one kitchen on screen (tickets, canvas, joystick, buttons); used by
                  the real kitchen and the practice kitchen
Hud.tsx           tickets, star bar, end card, small pictures
ResultView.tsx    ranked leaderboard (best + latest per team) for results screens
sync.ts           RoundNet only: kitchen transactions + optimistic view, positions
logic/            pure rules (no React/Firebase/canvas) + tests
  kitchen.ts      createKitchen, settle, applyAction, planGrab (all the rules above, incl.
                  plates coming back dirty and washing), totalPlates, helpers
  orders.ts       seeded order plan, pacing, time limits by difficulty, tips, matching
  scoring.ts      star targets, stars, 0-100 score
  guide.ts        practice: the next step and where the arrow points
  opening.ts      when the kitchen opens (ready flags, early start)
  practice.ts     the practice kitchen's content (map, quick cooking, one order)
  map.ts          reading the map text
play/             engine (loop, input, drawing calls), joystick, movement, timing,
                  opening (watches the ready flags / opening time)
render/           canvas drawings: items (raw beans = a heap of separate beans, mashed =
                  one smooth dome, dirty plate = smeared grey plate), kitchen tiles
                  (cutting board, sink, dirty-plate tray, plate stack with a count...), cooks
bots.ts, Lab.tsx  dev-only test page with bots
```

## How the sync works
- One shared value `kitchen` per team. Each Grab/Work is one transaction:
  `applyAction(settle(current, now), action, now)`. Two players grabbing the
  same thing: exactly one gets it; the other sees "Someone beat you to it".
- Plates are counts in the kitchen: `plates` (clean, on the stack), `dirty`
  (waiting on R), `returns` (times served plates come back); plates in hands, on
  counters or in the sink are items (`plate`, `dish`, `dirty`). `totalPlates`
  never changes (the fuzz test checks it).
- Timers are start times (`pot.at`, `item.from`, `order.until`, `returns`). `settle`
  applies everything that finished, in time order, never twice, so the kitchen
  is right even if nobody acts for a long time.
- Kitchen time = `net.roundElapsedMs() - openAt`, so a host pause pauses cooking
  and orders. `openAt` = the shared `open` value (written once, by the first
  phone that sees everyone ready) or `tutorialMs`. Ready flags are shared
  values `ready-<player id>`. All of them are write-once.
- The practice kitchen uses the same engine and rules on a fake in-memory net
  with only this player, so nothing of it is shared.
- Positions are not in the kitchen: ~8 messages/s while moving, drawn 150 ms behind.
- A teammate offline for 5 s: any phone puts what they held on the nearest
  free counter (or the dashed floor spot) and stops their kneading. Safe if several do it.

## Testing
- **Logic**: `npx vitest run src/rounds/01-tang-yuan` (119 tests: every recipe
  through the full flow (knead, mash, fill, cook, plate, serve, plate comes back
  dirty), washing (take from R, sink, wash, back on the stack, pause/resume, no
  plates left, last dirty plate race, returns in order), plain dough,
  every refused action (storage with full hands, raw beans onto dough / into a
  cooker, taking out without a plate, serving plain...), races for an
  item / a cooker's food / one cooker, pause+resume of kneading and mashing, cook/ready/burnt timing and a long idle gap, expiry
  charged once, order time limits by difficulty, pacing, star targets sanity,
  disconnects, same seed = same orders, fuzz (plates never made or lost), the
  practice guide walking every recipe in step order through washing, the
  opening logic incl. a late older snapshot).
- **Lab**: `npm run dev`, open `/dev/round/tang-yuan` (on a phone: Network URL, ⚙
  opens the panel). Bots skip the tutorial at once, so finishing (or skipping)
  your practice starts the 3 s countdown. "Skip tutorial" jumps the clock to the
  kitchen (like a late phone). Then: bots 0-5 (bots wash too: they fetch a dirty
  plate when the stack is empty or they have nothing better to do), speed, fake
  lag, spawn items (incl. a dirty plate) or orders, spoil all cookers, plate
  counts, live state.

## Numbers seen in testing (Lab bots = perfect players, speed ×1)
With washing, 3-minute kitchen, 4 plates (2026-12-26, bots on the fake net under
fake timers): 1 bot alone 140 pts (6 served, 3 missed); 2 bots 337 (11 served);
3, 4 or 6 bots ~440 (14 served, 0 missed, ~12 washed: the order supply is the
cap). Star targets are again about 11% / 24% / 37% of the team score
(4: 50 / 105 / 165). Not yet played by real people with washing.

Before washing, 5-minute kitchen (2026-12-25, headless Chromium):
- 3 bots + an idle human (team of 4): 881 pts, 25 served, 0 missed in 5 min
  (every order that came; 5 bots got the same, so the order supply is the cap).
- 1 bot alone (team of 2 with an idle human): 385 pts, 14 served, 4 missed.
- Star targets are about 11% / 24% / 37% of the perfect team-of-4 score
  (4: 100 / 210 / 330). Real players are much slower than bots (walking,
  learning the plate and empty-hands rules), so first-timers should reach
  1-2 stars; 3 stars needs a team that splits the jobs.

## Open questions for the owner
- Star targets (content `starTargets`) and order pacing need real playtesting.
- The practice recipe is both fillings (owner 2026-12-28). Set `practice.recipe` to
  'sesame' for a shorter one.
- Name tags on cooks are 13 px (16 px does not fit at this tile size); everything
  else on screen is ≥16 px.
- If the host adds +30 s, the kitchen still closes at its planned time (the
  kitchen length is fixed when it is created).
- Plates (4), return delay (5 s) and wash time (2.5 s) need playtesting: with
  4 plates a team that never washes runs dry after 4 dishes.
- The plate-count badges on the plate stack / dirty spot are drawn on the
  canvas and are smaller than 16 px on a 375px phone (the plates are drawn
  too, so the badge is extra).
- "Bigger" orders (2 plates on one ticket) were not added: difficulty is the
  number of fillings (1 = less time, 2 = more time and points).
