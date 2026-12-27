# Self-paced teams: plan

Before this change the host ran one phase for the whole room
(lobby → (intro → playing → results) × 13 → final → end), so fast teams
waited for slow ones. Now **each team moves through the year on its own**.

## Phases

**Room (global)**, `state/phase`:

| phase   | meaning |
|---------|---------|
| `lobby` | joining, making teams |
| `game`  | the host pressed Start: every team plays at its own pace |
| `end`   | the EBENEZER reveal (all teams finished their puzzle, or the host pressed Reveal) |

**Team**, `teamState/{tN}/phase`:

```
intro (round 1) → playing → results → intro (round 2) → … → results (round 13) → final (puzzle)
```

- `intro`: no timer. Phones show the round title, instructions and a big
  **I'm ready** button. When every *connected* member of the team has tapped
  it, the team's round starts (`playing`, with its own `endsAt`).
- `playing`: the round's own length (`playMs` / `playMsFor`, × room timer
  factor). Ends when time is up (+ `submitGraceMs`) or 1.5 s after the
  team's phone reported a final score.
- `results`: the team's score, letter and the round's ResultView, and a
  **Continue** button. When every connected member tapped it, the team goes
  to the next round's `intro` (or to `final` after the last round).
- `final`: the team's own unscramble puzzle with its own timer
  (`final.solveMs`). Solving early is fine; the team then waits for the reveal.

## DB shape (changes)

```
rooms/{CODE}/
  state       { phase: lobby|game|end, autoAdvance, soundOff?, paused? }   global
  teamState/{tN} { phase, roundIndex, roundId, attempt, endsAt, pausedLeftMs, durationMs, skipped }
  go/{uid}    "roundId:attempt:phase"   the player's I'm ready / Continue tap
```

Everything else stays: `holders/{tN}`, `turns`, `passed/{tN}`, `passReq/{tN}`,
`subs/{roundId}/{tN}`, `stats/{roundId}/{tN}`, `final/{tN}`, `ready/{uid}`
(round code downloaded), `adjust/{tN}`. These were already per team.

`go/{uid}` holds a *step key*. A tap counts only while the key matches the
team's current step, so old taps never leak into the next round and nobody
has to clear them.

The round's seed is still `${meta.seed}:${roundId}:${attempt}` (same for
every team at the same attempt). Multiplayer data stays at
`net/{CODE}/{roundId}-{attempt}/{tN}` (already per team).

## Who writes what

| who | writes |
|-----|--------|
| host (engine + buttons) | `state`, `teamState`, `holders`, `turns`, `passed`, `passReq` (clear), `assign`, `teams`, `adjust`, clearing `subs` |
| player | own `players/{uid}`, own `ready/{uid}`, own `go/{uid}`, `passReq/{own team}` |
| team's holder (reporter) | `subs/{roundId}/{tN}` and `stats/{roundId}/{tN}` while the TEAM is playing that round |
| any team member | `final/{tN}` once, while the team is in its `final` phase |

## Rules

- `subs` / `stats`: `holders/$teamId === auth.uid`, `state/phase === 'game'`,
  `teamState/$teamId/phase === 'playing'`, `teamState/$teamId/roundId === $roundId`.
- `go/$uid`: only your own, a short string.
- `final/$teamId`: once, team member, `state/phase === 'game'` and
  `teamState/$teamId/phase === 'final'`.

## Host engine (runs on `/host`, every 300 ms)

1. Pass requests, late joiners → smallest team, reporter failover per team.
2. If the room is in `game` and not globally paused, per active team:
   - no `teamState` yet (an empty team got its first player) → start round 1 intro;
   - `intro` and all connected members tapped → `playing`;
   - `playing` and (time up + grace, or score in for 1.5 s) → `results`;
   - `results` and all connected members tapped → next `intro` / `final`.
   - "Auto-advance" off = teams only move on when the host presses their buttons.
3. Every active team in `final` and each one solved or out of time → `end`.

## Host controls

- Global: **Pause all / Resume all**, Stop all sound, Auto-advance, **Reveal the word**, team admin.
- Per team: Pause / Resume, +30 s, End round now (playing), **Start now** (intro),
  **Move on** (results → next), Skip round (no points, still the letter), Replay round.

## Edge cases

- **Late joiners** go to the smallest team and follow that team's step.
- **Moving a player** mid-game: they follow the new team's step at once. If they
  held the phone, the old team's phone is passed. An old tap counts only if
  the new team is on the very same step.
- **Disconnects**: only connected members are waited for. Someone who comes
  back during an intro is waited for again.
- **A team with 0 connected players** never starts its next step by itself
  (nobody can tap). Its playing timer still runs out into results. The host
  can press Start now / Move on / Skip. Such a team also blocks the automatic
  reveal; the host presses Reveal.
- **An empty team** (no members) sits out and is ignored everywhere.
- **Pause**: a team pause freezes that team's timer. "Pause all" freezes every
  timer AND stops all automatic moves (ready taps wait). "Resume all" resumes
  every paused team.
- **Replay** (per team): that team's attempt + 1, back to its intro; its score for
  the round is cleared; saved best stats stay.
- **Skip** (per team): to results, no points, the letter is still given.
- **Spectating** in multiplayer rounds only sees teams that are in the same round.
- **Phone reload**: the phone reads its team's `teamState`, so it lands on the
  same step (and the round's own reload handling still applies).

## Screens

- Phones: a month-by-month **trail** (January → December, one step per round),
  in the lobby, intro, results and after the puzzle. Done steps show ✓ and the
  letter (or ★ and points), the current step is highlighted ("📍 You are here")
  with the action card, future steps show 🔒.
- Host: one wide track with every team's token at its step, then a card per team
  (step, phase, timer, progress note, ready count, controls) and the scoreboard.
- Months per round live in `src/config/track.config.ts` (owner: check them).

## Addendum (2026-12-25): trail menu, team leaders, no EBENEZER

Owner's changes on top of the plan above. Where they differ, this wins.

- **EBENEZER is gone**: no letters, no letter rounds, no final puzzle, no
  `final` team phase, no `final/{tN}`. FNBS Dash and The Flooded Bathroom were
  removed too: 11 rounds.
- **Team phases**: `trail → intro → playing → results → trail (next stop) … → done`.
  Start puts every team on `trail` at stop 1. After the last round's results the
  team is `done` and waits.
- **Trail = main menu** on the phones: a squiggly road, one dot per stop. Tap a
  dot (or ◀ ▶ / swipe in the pop-up) to read about a stop. Done stops show the
  team's points; the current stop has the leader's **Start**; later stops are
  locked (`stopStatus` in `core/room/logic.ts`). Side stops (`side: true` in
  game.config.ts: Baby Photos, New Faces) branch off the road but are still required.
- **Team leaders**: `leaders/{tN}: uid` (host-only). Default = first to join.
  `actingLeader` = the leader if online, else the next connected teammate (join
  order, going round). The leader writes `go/{uid} = "<roundId>:<attempt>:trail"`;
  the engine moves the team to the intro when the acting leader's tap matches
  (`leaderStarted`). Host **Start now** still works on the trail.
- **Everyone finishes**: in everyone-plays rounds a phone whose game is over while
  the team still plays shows a "You're done! Waiting for your team…" card. The
  team goes to the trail only after everyone tapped Continue (unchanged rule).
- **End**: every active team `done` (or host **End game**) → room `end`: final
  scoreboard with fun titles, then the **Year Overview** (phones: one scroll;
  host: slideshow). Words and photo paths in `src/config/overview.config.ts`.
