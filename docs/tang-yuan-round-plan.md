# Build the round: Tang Yuan Kitchen

Build the `tang-yuan` round for our youth group party game. It is a frantic co-op cooking game: one team shares one small kitchen, live, each on their own phone. Orders come in, players prep, cook, plate, serve and wash dishes before time runs out. One level, 5 minutes.

This replaces the old "catch the falling tang yuan" idea.

**First:** read the current project and `hike-round-plan.md`. Reuse the joystick, shared canvas helpers and `RoundNet` if they exist. If they do not, build small reusable versions in shared code. Tell me your plan and anything unclear before coding.

## Controls

- **Joystick** (left thumb): move.
- **Grab** (right): pick up, put down, combine, plate, serve, trash.
- **Work** (right): cut, roll or wash. Tap once and it keeps going while you stand there. Walking away pauses it and **progress is saved**, so anyone can finish it.
- The tile you are facing is highlighted, and the Grab button shows what it will do ("Take dough", "Serve").
- You can hold one thing at a time. Players do not block each other.
- Setting to swap sides for left-handed players.

## Kitchen

The whole kitchen fits on one portrait phone screen, with no scrolling. Keep the map as editable text in `content.ts`:

```
C D B S C X C C
K . . . . . . C
K . . C C . . R
C . . C C . . R
C . . . . . . C
W . . . . . . O
C V T C P P C C
```

| Tile | Station | What it does |
|---|---|---|
| D | Dough crate | Unlimited raw dough |
| B | Red bean crate | Unlimited whole beans |
| S | Sesame crate | Unlimited sesame, ready to use |
| K | Cutting board (2) | Turns whole beans into mashed beans |
| R | Rolling station (2) | Turns raw dough into rolled dough |
| P | Pot (2) | Boils one tang yuan portion each |
| C | Counter | Holds any one item. Anyone can pick it up |
| V | Clean plate rack | Starts with 2 clean plates |
| T | Dirty plate return | Served plates come back here dirty |
| W | Sink | Washes dirty plates |
| O | Serving window | Hand in finished orders |
| X | Trash | Throws away food, never plates |
| . | Floor | |

There are only **2 plates in the whole game**, always. They can never be destroyed, lost or copied.

## How to make an order

1. Take dough and **roll** it at a rolling station.
2. Prepare the filling: beans must be **mashed** on a cutting board. Sesame needs no prep.
3. **Combine** rolled dough with one or both fillings, on a counter or by using one on the other.
4. Put it in an empty **pot**. It cooks by itself.
5. When it is ready, take it out **with a clean plate**.
6. **Serve** it at the window.
7. The dirty plate appears at the return a few seconds later. **Wash** it at the sink, and it goes back to the clean rack.

**Recipes**

| Order | Needs | Points |
|---|---|---|
| Red bean | rolled dough + mashed beans | 20 |
| Sesame | rolled dough + sesame | 20 |
| Double | rolled dough + mashed beans + sesame | 35 |

**Rules for combining**

- Fillings only go on **rolled** dough. No duplicate fillings.
- Raw dough, whole beans, or dough with no filling cannot go in a pot.
- Once in the pot, fillings cannot be changed.
- Invalid actions do nothing except a small shake and a short hint. Never lose an item.

**Pot stages**

| Stage | Default | Look |
|---|---|---|
| Cooking | 12s | Sunk, with a progress ring |
| Ready | 10s | Floating, with a check mark |
| About to spoil | last 4s of Ready | Flashing warning and beeps |
| Spoiled | after that | Grey sludge and smoke |

A spoiled portion blocks the pot. Someone must take it out **with a clean plate** and dump it in the **trash**. That plate is then dirty in their hands and has to be washed. A served dish must not be spoiled.

## Orders and score

- Order tickets sit along the top, with a picture of the recipe and a shrinking time bar.
- The first order appears right away. New ones arrive about every 22 seconds, speeding up to about every 14. At most 4 are open. If none are open, send one right away.
- Each order lasts about 75 seconds, going down to 55 late in the round.
- The first two orders use a single filling, then doubles start to appear.
- **All teams get the same planned sequence of recipes** from the round seed, so it is fair.
- Serving fills the matching order that expires soonest.
- Fast delivery adds a tip of up to 10 points.
- An expired order costs 10 points. The score never goes below 0.
- Serving something nobody ordered is refused, and you keep holding it.

**Minimum score**

- There is a target score, shown the whole time as a bar with 3 stars. One star is the minimum: "Auntie approves". Below that: "Auntie is disappointed".
- Missing the minimum does not stop the party game from moving on.
- Starting guesses for 4 players: 60 / 120 / 180. Keep separate editable targets for 2, 3, 4, 5 and 6 players, since bigger teams have more hands. I will tune these after playtesting.

**Saved scores**

- Save each team's final score for this round in the room: raw points, stars, orders served, orders missed. It must survive a refresh.
- On a replay, keep the team's best score and also show the latest.
- Show a ranked leaderboard on the results and host screens. During play, the host screen shows each team's live score.
- Also report the normal 0-100 round score to the main game, based on points compared with the 3-star target for that team size, capped at 100.

## Keeping the kitchen in sync

The hard part is two people grabbing the same thing at the same time. Do it this way:

- Write the whole kitchen as **pure functions**: `settle(state, now)` and `applyAction(state, action, now)`. No Firebase, React or canvas inside.
- Every Grab or Work action runs `applyAction` in a **transaction** on that team's kitchen state. If two people grab one item, exactly one gets it.
- Show the result on the player's own phone immediately, then correct it if the transaction says no.
- **Do not run timers over the network.** Save start times, such as `cookStartedAt`, and work out cooking, cutting, washing and order time from the server clock. `settle` applies whatever has finished since the last action, always with the same result, and never twice.
- Orders and penalties must be correct even if nobody touches anything for 30 seconds.
- Player positions are separate: sent about 8 times a second, only while moving, smoothed on other phones. Never put positions in the kitchen state.
- Pausing the game must pause cooking and order timers too.

Add this to `RoundNet` if it is missing, in both the real and fake versions:

```ts
updateShared<T>(key: string, fn: (current: T | null) => T | undefined): Promise<{ ok: boolean; value: T }>;
```

If a player disconnects for more than 5 seconds, put what they are holding on the nearest free counter. If none is free, use a small overflow spot on the floor that anyone can grab from. Teams of 2 to 6 must work, and `/dev` should also work solo.

## Look and feel

- Cozy, bright cartoon kitchen seen from above, slightly angled. Draw original art, characters and sounds. Do not copy assets, names or logos from an existing game.
- Items must be easy to tell apart at small size: different **shape**, not just color. Rolled dough is flat, beans are red and lumpy, sesame is black dots.
- A small picture above combined food shows what is inside it.
- Auntie reacts at the serving window with short lines: "Too slow!", "Okay, not bad.", "Who made this one?"
- Before the round, show a 20 second picture recipe card, with no long text.
- Sound is optional. The game must make sense while muted.

## Performance

- Load this round with a dynamic import, and preload it during the previous results screen.
- Canvas 2D for the kitchen, React only for menus, tickets and buttons. Keep moving things out of React state.
- Clean up all loops, listeners and sounds on exit.
- Aim for about 50+ FPS on an average phone, on a 375px wide screen, including short iPhone screens with the browser bars showing.

## Files

```
src/rounds/01-tang-yuan/
  index.ts      Game.tsx      README.md
  content.ts    # map, recipes, times, points, star targets, order pacing, Auntie lines
  logic/        # pure rules: state, settle, applyAction, orders, scoring + tests
  render/       # kitchen, players, items
  sync.ts       # uses RoundNet only
```

Everything I might tune goes in `content.ts`. This folder must not import Firebase or another round.

## Tests

Write logic tests for:

- Each recipe from crate to served
- Every invalid combination
- Two players grabbing the same item, or the last clean plate
- Two players loading the same pot
- Pausing and resuming cutting, rolling and washing
- Cooking, ready and spoiled timing, including a long gap with no actions
- Spoiled food: plate it, trash it, wash the plate
- The plate count is always exactly 2, checked after hundreds of random actions
- Order expiry is charged only once
- Disconnecting while holding something
- Same seed gives the same recipe sequence

`/dev/round/tang-yuan` needs: 0-5 simple bots, player count, a time speed slider, fake lag, a button to spawn any item or order, a "spoil all pots" button, and a view of the live kitchen state.

## Build order

Stop after each step, tell me how to test it, and wait for my OK.

1. Kitchen logic and tests only, no graphics.
2. Solo playable kitchen on a phone: movement, stations, full recipe loop.
3. Orders, scoring, stars, results.
4. Multiplayer with the fake network and lag, then Firebase with 3-4 real phones.
5. Saved scores, leaderboard and host screen.
6. Art, Auntie, sounds, polish and balancing.
