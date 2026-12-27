# 4 More Newcomers! (side stop, July–August)

A short side stop off the main road, titled **"4 more newcomers!"**: Sarah, Sarah, John and Isabella.

- Four cards, top to bottom (order = the `newcomers` list in `content.ts`). Each has a clue, its own text box and a
  **Check** button, and is checked on its own.
- Clues: Sarah, John and the other Sarah each show a **KJV Bible verse with the name blanked out** ("____") plus the
  reference, so players have to flip to it. Isabella's card just says "Process of elimination :)".
  Verses (owner TODO: double-check the text): Genesis 49:31 (Sarah), Acts 4:6 (John), 1 Peter 3:6 (Sara).
  Every spelling in `accept` is blanked, case ignored (so "Sara" in 1 Peter is blanked too).
- Matching: case, spaces and punctuation ignored; the whole answer **or its first word** counts, so "Sarah Lin",
  "Sarah P" and "sara poon" are all Sarah. One wrong/missing/extra letter is OK for names of 4+ letters (`typoMinLength`).
  The two Sarah cards are **interchangeable** (same `group`): any Sarah is right in either one; the team just needs two.
  Another newcomer's name in the wrong card says "That's another newcomer! 👉 try a different card."
- **Everyone plays, answers shared by the team**: any phone can answer any card. A right answer is saved once for the team
  (`n-<card id>`, value `{ by: name }`), so every phone sees the card turn green with ✓, the name and who named it.
- When all four are named: "🎉 Welcome, Sarah, Sarah, John and Isabella!" and a big **Clear stage → back to the road**
  button. Each player taps it (`c-<player id>`); the round ends when every online teammate has, or at the time cap.
- Score: 25 per newcomer named (`pointsPerNewcomer`), nothing off for wrong tries. Time up = partial score.
  Host card note: "2/4 named", then "Clearing 1/3". Only the reporter phone's result counts (the core's rule).
- Photos are optional: set `photo: '/private-photos/newcomer-sarah-1.jpg'` (git-ignored folder) on a newcomer. It shows
  once the card is answered and on the results screen; no photo or a missing file shows the emoji (🙋‍♀️ / 🙋‍♂️).
- No sound.

Files: `content.ts` (all text, names, verses, spellings, points), `logic.ts` (matching, verse blanking, team status,
score; tested in `logic.test.ts`), `Game.tsx`, `ResultView.tsx` (the four names + every team's score), `parts.tsx`
(avatar with emoji fallback, CSS), `Lab.tsx` (`/dev/round/newcomers`: bots that guess wrong sometimes, type Sarah
variants, then clear the stage).
