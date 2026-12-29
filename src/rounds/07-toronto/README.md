# Round 07: Toronto, August (Hebrews word hints)

Heads-up style. One person holds their phone on their forehead, screen facing the team.
The team gives **spoken** hints (no acting, never say any part of the word, no spelling, rhymes or
other languages). The guesser gets as many as they can in one turn, then the next person goes.
Every phone of the team plays at once (`everyonePlays`).

## How a round goes
- Turns = size of the **largest team**. Smaller teams wrap from the front of their order, so some
  people go twice. A team plays its turns back to back on its own clock (`net.roundElapsedMs()`).
- Each turn: **get ready** (12 s: last turn's words, "Emily is guessing! Next up: Josh", then 3, 2, 1),
  then **60 s** of play. After the last turn: 10 s with the final recap and the closing card
  "Consider Jesus, the Apostle and High Priest" (Hebrews 3:1).
- **No overall round timer** (`untimed`, the owner's decision): only the current turn's 60 s
  (and the get-ready count) is shown. The round calls `onFinish` by itself once the last turn and
  the closing card are over: turns × (60 + 12) s + 10 s, about 5 min for teams of 4, 7 min for 6.
  The core's `durationMs` is then only a hidden safety cap (about 20 min) and never changes the
  turn lengths. If time still runs out (host "End now"), the partial score is reported.
- When the round is NOT untimed (old behaviour), `playMsFor` in `index.ts` gives the round's length
  and the turns shrink evenly if `durationMs` is shorter (fast dev timers). The core ignores
  `playMsFor` for untimed rounds, so it is kept only for that case.
- Pausing on the host stops every phone's timer (the timeline is built on `net.roundElapsedMs()`).

## Who sees what
| Phone | Get ready | During the turn |
|---|---|---|
| Guesser | "You're guessing!", **I'm ready** (asks for tilt), Skip my turn | The word, huge, + timer. Green ✓ / orange ↷ flash on each mark |
| Judge (next person up) | "You're the judge" | The word, **GOT IT**, **PASS**, **Undo**, timer |
| Teammates | Who's guessing, the rules | The word, big, + timer |
| Host screen | Turn number and live points per team (**never the words**) | |

- If the judge is offline, the next connected teammate is judge. If nobody else is on the team
  (solo testing), the guesser's screen halves are GOT IT / PASS.
- If the guesser is offline, the judge can "Skip turn for Emily" during get ready, or just keep
  scoring with teammates seeing the word.
- When time runs out mid-word, GOT IT still counts for 1 more second (`graceMs`).
- No sounds (project rule): the last 5 s flash and grow, and phones that support it buzz.

## NOT IN PERSON MODE (playing over a call)
Anyone taps **NOT IN PERSON MODE** on the get-ready screen (the judge and teammates can also switch it
on during a turn). It is shared (`remote`), so it changes the whole team's phones:
- The guesser's phone never shows the word (`screens/RemoteGuesser.tsx`): timer, judge's name, got / passed count. No tilt.
- Every teammate sees the word and gives hints over the call; the judge has GOT IT / PASS / Undo.
- The judge's name is in small text on every phone. Turns still change every 60 s.
"Switch back to in person" is on the get-ready screen.

## Marking a word: three ways, all the same
1. **Judge buttons** (main).
2. **Tilt** (bonus) on the guesser's phone: screen down to the floor = got it, up to the ceiling = pass.
   "I'm ready" asks for motion (iPhone needs a tap and HTTPS), then "Tilt down once to test"
   decides which sign is "down" on this phone. Nothing in 5 s → buttons only, and the team sees a
   small note. The first second of each turn is ignored, and the listener is removed after every turn.
3. **Tap halves** on the guesser's phone when the team has no judge.

Every mark carries the turn and card number and is saved in a transaction that checks them, so
when the judge and the tilt both fire on one card only the first counts. Late marks from an old turn
are ignored.

## Score
1 point per word got. Team score 0-100 = **average points per turn** ÷ `targetPerTurn` (10) × 100,
capped, so team size never matters. Results show team totals, average per turn, best turn,
most passed word and most passes, then the Hebrews 3:1 card.

## Words
All in `content.ts` → `categories`, each with a one-line `enabled` switch. Each team gets its own
seeded order with the categories spread evenly, so neighbouring teams never hear the same words at
the same time. A team never sees a word twice; if it uses every word, the passed ones come back
reshuffled. `refs` (optional verse per word, shown in the recap) is empty: only add references you
have checked. In development the console (and the lab) warns about duplicates, or if there are
fewer than 20 words per turn of the largest team.

## Files
- `content.ts`: words, timings, score target, tilt numbers, every bit of text.
- `logic/`: `turns.ts` (timeline, turn order, judge, skip), `words.ts` (deck), `cards.ts` (marks,
  history, score) + `logic.test.ts`. Pure.
- `tilt.ts`: motion permission, sensor, the tilt detector (pure, replayable). No game rules. Tests in `tilt.test.ts`.
- `sync.ts`: shared keys over RoundNet only (`plan`, `t-<turn>`). Tests in `sync.test.ts`.
- `screens/`: `Ready`, `Guesser`, `Judge`, `Teammate`, `End`, shared `parts`.
- `Game.tsx`: puts it together. `ResultView.tsx`: results. `Lab.tsx` / `TiltLab.tsx`: dev pages.

## How to test (build steps)
1. **Decks, turn order, scoring:** `npm test` (the Toronto tests are in `logic/logic.test.ts`,
   `tilt.test.ts`, `sync.test.ts`).
2. **Solo with tap buttons:** `/dev/round/toronto?generic=1` (a team of one: tap the top half for
   GOT IT, the bottom half for PASS). Or `/dev/solo`, "Start at" Toronto, for the real room flow.
3. **Tilt on real phones:** `npm run dev:https`, open `https://<laptop-ip>:5174/dev/round/toronto?tilt=1`
   on the phone (accept the certificate warning), tap **Enable motion**, then **Calibrate** and tilt
   down once. Hold it on your forehead and tilt down and up: watch the live z, the state and the
   trigger log. Try shaking and laughing (should not trigger). Tune the numbers on the page, then
   copy the ones that work into `content.ts → tilt`. "Copy recording" gives the last 10 s of readings
   for a test. Note: over `dev:https` only the test page works; the full game can't reach the
   emulator from an HTTPS page (mixed content). To try tilt inside a real game, deploy
   (`npm run deploy`) and play on the Firebase Hosting site.
4. **Judge and teammate phones:** `/dev/round/toronto` shows every phone of a team side by side
   (players 1-6, other teams' sizes, 15 s turns, speed, auto-judge, offline toggles, "Untimed" on by
   default like the real game). Then a real
   test with 3-4 people on `npm run dev` + `npm run emulators`, everyone on one team.
5. **Host, recap, results:** run `/dev/simulate` or a real room; the host card shows "Turn 2/4 · 13 pts"
   (never words), results show totals, awards and the closing verse.
