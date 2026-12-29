# Thanksgiving Bible Krillion (November)

A small version of the owner's Bible Krillion game (sister project, called "Bible Dive" in its README).
Everyone plays on their **own phone** (`everyonePlays`), **at their own pace**. 7 open prompts
("Name an animal mentioned in the Bible"), typed answers. Rarer right answers climb higher and score more:

| Tier | Climb | Points |
| --- | --- | --- |
| 🦐 Plankton (what almost everyone says first) | sea floor | 10 |
| 🐟 Schooler (common) | sea | 30 |
| ☁️ Rare (you have to think) | sky | 60 |
| 🌙 Deep Cut (really know your Bible) | high sky | 85 |
| 🌌 Krillion (Bible nerds only) | space | 100 |
| 🍂 Not on our list | | 0 |

## Secret answers
Players never see the answer lists: no reveal, no sample answers, nothing in the results.
After answering, a player sees only what they typed, its tier (badge + krill climbing) and the points.
Nobody sees what a teammate typed, only teammates' points and who has passed (they can talk).
(A close spelling still asks "Did you mean …?", and an ambiguous one "Be more specific: A or B?".)

## Flow (each player on their own)
1. The game's general "I'm ready" step comes before the round (no intro screen here).
2. Every question once, in order, **30 seconds each** (`questionMs`, big countdown next to the question):
   keep typing guesses until one is **on the list** (or **Skip**) → answer card (tier + points) → big **Next** button.
   Like the real Krillion, a guess that is not on the list does NOT use a try: the bottom of the screen says
   `❌ "pizza" isn't on the list. Try again!`, the box clears and the keyboard stays open.
   If the 30 s run out with no listed answer: "⏰ Time's up!" card, 0 points, and the try is used.
   No waiting for teammates between questions.
3. After the last question, a player under **200 points** retries: they go back to the questions where they
   scored less than 100 and still have tries left (`maxTries` = 3 per question, the first one included; a Skip
   uses a try, and so does running out of time). Each retry gets a fresh 30 s. They must give a NEW answer (repeating
   one they already gave for that question says "You already said … here" and uses nothing). The question keeps
   their best points. They cycle round until they reach 200
   or nothing is left to try.
4. At 200+ (after every question was played once): "You passed!" and a waiting screen with each teammate's
   points and status (✅ passed, ⏳ still going, 🏁 done without passing, 📴 offline). No answers.
   With nothing left to try under 200: "No more tries" and the same waiting screen.
5. **The round ends when every connected teammate has passed or has nothing left to try**, or at the time cap.
   Offline players never hold the team up. A finished player can watch any teammate who is
   still playing (`Watch.tsx`): their question, clock, typing and last answer, live (owner 2026-12-28).

`playMs` in `config/game.config.ts` is only a **safety cap: 420 s** (7 min: 7 questions × 30 s plus retries).
The round clock shows on the phone only in the last minute. Most teams should finish in 4-6 min.

## Score (0-100)
Each player's points count **up to 200** (the pass mark), as a share of 200, then the team's average:
`score = average of min(points, 200) / 200 × 100`. So 100 = everyone passed; a player on 150 adds 0.75.
Points above 200 don't add more, so the best move for a passed player is to help teammates get there.
Players counted: anyone online, plus anyone who answered and then left.

## Answering
- Enter or **Go** submits. A close spelling asks "Did you mean …?" (Enter / **Yes!** confirms, or edit it).
- A guess that is not on the list, or an answer already given on an earlier try of that question, uses nothing:
  a message at the bottom, the box clears, keep guessing. Only a listed answer locks in (uses a try, scores its tier).
- Out of time (30 s) or **Skip** = 0 points and uses a try. Judging a guess is `judgeGuess` in `logic/guess.ts`.
- Small words (the, of, and…), plurals, dashes and the prompt's `ignoreWords` never matter
  ("jordan" = "River Jordan" = "Jordan River"). Matching is in `logic/matching.ts` (adapted from the reference game).

## Change things in `content.ts`
- Prompts and their order, `enabled` (Money and Body-part idioms are in there but switched off).
- Answer lines: `'Name / Also accepted | note (for you, not shown) | hidden spellings, comma separated'`.
  To move an answer to another tier, move its line to another list (`plankton`, `schooler`, `rare`, `deepCut`, `krillion`).
- `points` per tier, `passPoints` (200), `maxTries` (3), `questionMs` (30 s per question), tier labels/emoji/colours, all words on screen.

## Network (RoundNet)
- Each player writes only their own shared key `p-<playerId>` (with `updateShared`):
  `{ n: name, l: last question index, a: { [promptId]: { t, k, p, n, g } } }`
  = best answer text, best tier, best points, tries used, answers given (to stop repeats).
  A refresh reads it back, so progress (and the retry position) is kept.
- The question clock: when a question opens, the phone saves `q-<playerId>` = `{ key: '<promptId>:<tries used>', at }`
  with `at` = `net.roundElapsedMs()` (the play clock: same on every phone, stops while the host has paused).
  A refresh reads it back, so the 30 s keep counting instead of starting over (`questionLeftMs` in `logic/round.ts`).
- `logic/round.ts` works out from that record which question a player is on (`nextPrompt`) and whether they
  are playing / passed / out (`playerStatus`). Everyone done = `everyoneDone(rows)` over `net.teammates` (connected).
- The reporter phone sends progress ("2/4 passed · 340 pts"); every phone calls `onFinish` once at the end with
  `stats { teamPoints, avgPoints, players, passed }` and `awards` (each player's points and ✅ passed / ⏳ not).
- `ResultView` ranks teams by score and shows passed count, team points and each player's points. No answers.
- Without a net (solo harness) it plays as a team of one.

## Files
- `content.ts`: all prompts, answers, points, rules, text
- `Game.tsx`: the phone screen · `parts.tsx`: climb strip, tier badge, team lists
- `logic/matching.ts`, `logic/bank.ts`: answer matching · `logic/guess.ts`: what a typed guess does (lock / not on the list /
  already said / did you mean) · `logic/round.ts`: saved answers, retries, the question clock, pass status, scoring
- `ResultView.tsx`: results screen · `Lab.tsx`: `/dev/round/bible-krillion` (bots that play at their own pace with a
  skill setting (they also make guesses that are not on the list, and sometimes freeze until the 30 s run out),
  "+25 s" to test the question clock, bot speed, time cap, put a bot offline, lag, live shared data, matcher test box)
