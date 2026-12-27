# Round 09: Volunteer Day (the needy garden)

The whole team tends **one shared 5×5 garden**, live, each on their own phone.
Pick a tool at the bottom, then tap a plot. Plant seeds, give each tree what it
asks for within 7 seconds (9 in the calm start), then tap the fruit (any tool) for points. It
starts calm and ends in RUSH HOUR.

- No round timer (`timer: false` in `game.config.ts`). First a **one-tree
  practice** on each phone (only on that phone, no timer, the tree cannot
  die): a strip on top shows the tree's life (Seed → Sprout → Young → Big →
  Fruit → Done) and one short line says what to do: plant it with Seed, Water
  it, Swat the fly, Spray the bugs, pull the weeds with Glove, then tap all 10
  fruits. A bouncing arrow points at the tool to use; a wrong tool only shakes
  the tree. Then "I'm ready!" (or "Skip practice" at any time).
- "Waiting for your team… (2 of 4 ready)" until every connected teammate is
  ready, then "Garden opens in 3, 2, 1" and **3 minutes of gardening** with
  the garden's own clock in the top bar. Phones that join or reload after the
  opening go straight into the garden. If nobody ever gets ready, the garden
  opens by itself just before the round's hidden 20 min safety cap.
- Requests: 💧 water drop → Water, one big fly → Swat (one tap;
  `swatsNeeded: 2` in `content.ts` brings back two taps), swarm cloud → Spray (also clears swarms on the
  plots right beside it), weeds beside the tree → Glove.
- Wrong tool: the tree shakes its head, a red ✖ shows, and you cannot act for
  0.5 s. Doing something a teammate just did is never "wrong".
- A missed request kills the tree: a stump for 2 s, then the plot is empty
  again. Weeds kill after 10 s. Fruiting and finished trees are safe.
- Points: 1 per fruit, +3 per fully picked tree, and if all 25 plots are
  finished trees: +25 and 1 per 2 s left (the round then ends early).
  Score = points / target for the team size (in `content.ts`), max 100.
- Results show points, trees finished, trees lost and fun awards per team.
  The host sees "42 pts · 5 growing · 2 lost" live for each team.

Everything you might tune (times, request mix, weeds, team-size multipliers,
points, targets, colours, all text) is in `content.ts`.

## Files

```
content.ts        every number and text
index.ts          the round definition (Game + Lab are lazy, ResultView is small)
Game.tsx          the phone screen: practice -> waiting -> garden, top bar, canvas, tools, end card
Practice.tsx      the one-tree practice (this phone only; real garden drawing)
opening.ts        the ready flags + opening time over RoundNet
Hud.tsx           top bar, tool row (+ practice arrow), waiting card, end card
ResultView.tsx    ranked teams with awards (host + phones, results screen)
sync.ts           one team's garden over RoundNet (no Firebase here)
bots.ts, Lab.tsx  /dev/round/volunteer-day test page
logic/            pure rules + tests (no React, canvas or Firebase)
  types.ts        Plot, Action, TreeView
  garden.ts       createGarden(content, cfg) -> settle / apply
  scoring.ts      points, 0-100 score, awards
  clock.ts        pause-aware clocks for solo and the Lab
  opening.ts      when the garden opens: splitTime, ready keys, proposeOpen
  practice.ts     the practice tree's steps (plant, water, fly, swarm, weed, fruit, done)
render/           canvas drawing: garden.ts, tree.ts (faces), icons.ts, engine.ts (the one loop)
```

## How the sync works

- **One shared key per plot** (`plot-0` … `plot-24`), so taps on different
  trees never fight. Every action is one `net.updateShared` transaction on one
  plot: `apply(plot, action, now)` (which settles first). Spray sends one
  transaction per plot it clears. My own taps show at once and are corrected by
  the transaction result or the next snapshot (plots carry a revision `v`).
- **`cfg`** (written once with `setOnce`, first phone wins) fixes the team size
  and garden length, so every phone uses the same rules even if someone joins
  late or the host adds 30 s.
- **Nothing ticking is stored.** A plot only saves when it was planted, when
  each request was met and when each weed patch was pulled. `settle` replays
  the tree from those times. Requests and weeds come from the round seed + plot
  number + planting number, so no phone is in charge.
- **Opening:** each phone writes `ready-<player id>` (`setOnce`) when its
  player taps I'm ready. The first phone to see every connected teammate
  ready writes `open` = round time now + 3 s (`setOnce`, so only the first
  write counts). Without `open`, the garden opens at `practiceMs` = round cap
  − garden − 5 s (`splitTime` in `logic/opening.ts`).
- **Clock:** garden time = `net.roundElapsedMs()` − the opening time. It is the
  same on every phone and stops while the host pauses, so pausing pauses every
  tree. The round ends (onFinish) when garden time reaches 3 minutes, when all
  25 are finished, or when the host ends the round (partial score).
- **Actions carry the planting number and the request number**, so a late or
  duplicate tap does nothing (and gets no penalty) and can never count toward
  the next request or a replanted tree.
- **Lag grace:** a tap made before the deadline counts if its transaction runs
  up to 400 ms after it. Trees only visibly die after deadline + 400 ms.
- **Fruit:** a player's quick taps go out together every 200 ms; a tree never
  gives more than 10.
- **Awards:** each plot keeps tiny per-player counts (`tally`), updated in the
  same transaction as the action, so they are exact and need no extra writes.

### Plot shape (and why it differs from the plan)

```ts
interface Plot {
  v: number;        // revision (older copies are ignored)
  n: number;        // planting number
  at: number;       // when it was planted
  met: number[];    // when each request was met (in order, so the index is implicit)
  half: number;     // request index that already has its first swat, only if swatsNeeded > 1 (-1 none)
  pulled: number[]; // when each weed patch was pulled
  fruit: number;    // fruits picked
  done: number;     // when the last fruit was picked (for the all-25 time bonus)
  lost: number;     // earlier trees here that died
  last: { by, tool, at } | null;  // for the teammate badge
  tally: Record<playerId, number[]>; // for the awards
  dev, ripe        // /dev only (forced request, grow now)
}
```

- `met`/`pulled` are plain arrays of times: requests come one at a time, in
  order, so `{index, at}` pairs were redundant.
- `half` replaces `swats`: it says *which* request has its first swat, so a
  swat can never leak into the next fly.
- `lost`, `done`, `tally` and `v` were added for scoring, awards and ignoring
  old copies. Firebase drops empty arrays and `null`, so `normalize()` fills
  them back in.

## How to test (build steps 1–6)

1. **Rules + tests:** `npm test` (`logic/opening.test.ts` covers the ready
   flags, the opening time and the practice steps; the other tests cover a tree's
   whole life, every request with right and wrong tools, death at the deadline
   and the lag grace, two players at once, late taps on old requests and
   replanted trees, one-swat flies (two with `swatsNeeded: 2`), weeds + a request, the 10-fruit cap with
   many pickers, a long-untouched plot, pause/resume, two phones agreeing, and
   ending early only with all 25 finished).
2. **Solo on a phone:** `npm run dev`, open `/dev/round/volunteer-day?generic=1`
   on your phone (Vite's Network URL). Play the practice tree (or Skip), tap
   I'm ready, wait out the 3 s countdown, plant with Seed,
   water when the drop shows, watch it grow, let one die (stump), pick fruit.
3. **All tools and phases:** same page, or the Lab. Calm (first 30 s: water and
   flies only, 9 s to answer), Busy (everything, 7 s), RUSH HOUR (last minute:
   faster). In the Lab, use "Force on plot" for any request and "+10 s" to jump.
4. **Multiplayer:** `/dev/round/volunteer-day` (the Lab): the practice comes
   first; bots tap I'm ready 2.5 s, 4 s, 5.5 s… after the start (untick "Bots
   tap I'm ready" to see the waiting card), "I'm ready (skip practice)" and
   "Open garden now" jump ahead, "ready 2/4 · garden opens at 15.0 s" shows the
   shared flags. Round length "no timer" is the real setup (20 min hidden cap).
   Also 0–5 bots with a
   skill slider, team size for the rules, time speed, fake lag (transactions
   take that long), "Trees cannot die", grow all, finish all 25, live JSON of
   one plot, FPS. Then real phones: `npm run emulators` + `npm run dev`, host a
   room, put 3–4 phones on one team, start at round 9 (or use `/dev/solo` with
   "Start at" 9 for one phone). Everyone should see the same garden and the
   teammate badges (colour + initial + tool) when someone else acts.
5. **Scoring, results, host:** finish a round; the phones show the end card
   with awards, the host shows live "pts · growing · lost" per team during play
   and the ranked ResultView (points, trees, lost, awards) after.
6. **Faces and polish:** trees look happy, needy (eyes up at the bubble),
   panicking (wide eyes, sweat, last 2 s with shaking and red flash), annoyed
   (weeds or a wrong tool) and joyful when fruiting. No sound (project rule);
   everything is visual.
