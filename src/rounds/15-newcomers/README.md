# 5 More Newcomers! (side stop, July–August)

A short side stop off the main road, titled **"5 more newcomers!"**: Sarah, John, Sarah, Su and Isabella.

- Five cards, top to bottom (order = the `newcomers` list in `content.ts`). Each has a clue, its own text box and a
  **Check** button, and is checked on its own.
- Clues: Sarah, John, the other Sarah and Su each show a **Bible verse with the name blanked out** ("____") plus the
  reference, so players have to flip to it. Isabella's card just says "rhymes with 'acapella', sounds like bisabella".
  Verses (owner TODO: double-check the KJV text): Genesis 49:31 (Sarah), Acts 4:6 (John), 1 Peter 3:6 (Sara), and
  Matthew 5:40 NKJV for Su ("If anyone wants to **sue** you and take away your tunic, let him have your cloak also.").
  Every spelling in `accept` is blanked, case ignored (so "Sara" in 1 Peter and "sue" in Matthew are blanked too).
  Su's card accepts "Su" and "Sue" (the blanked word); names under 4 letters get no typo allowance.
- Matching: case, spaces and punctuation ignored; the whole answer **or its first word** counts, so "Sarah Lin",
  "Sarah P" and "sara poon" are all Sarah. One wrong/missing/extra letter is OK for names of 4+ letters (`typoMinLength`).
  The two Sarah cards are **interchangeable** (same `group`): any Sarah is right in either one; the team just needs two.
  Another newcomer's name in the wrong card says "That's another newcomer! 👉 try a different card."
- **Everyone plays, answers shared by the team**: any phone can answer any card. A right answer is saved once for the team
  (`n-<card id>`, value `{ by: name }`), so every phone sees the card turn green with ✓, the name and who named it.
- When all five are named: "🎉 Welcome, Sarah, John, Sarah, Su and Isabella!" and a big **Clear stage → back to the road**
  button. Each player taps it (`c-<player id>`); the round ends when every online teammate has, or at the time cap.
- Score: 20 per newcomer named (`pointsPerNewcomer`), nothing off for wrong tries. Time up = partial score.
  Host card note: "2/5 named", then "Clearing 1/3". Only the reporter phone's result counts (the core's rule).
- Photos are optional: set `photo: '/private-photos/newcomer-sarah-1.jpg'` (git-ignored folder) on a newcomer. It shows
  once the card is answered and on the results screen; no photo or a missing file shows the emoji (🙋‍♀️ / 🙋‍♂️).
- No sound.

Files: `content.ts` (all text, names, verses, spellings, points), `logic.ts` (matching, verse blanking, team status,
score; tested in `logic.test.ts`), `Game.tsx`, `ResultView.tsx` (the five names, one row on a wide screen and 3 + 2 on a phone, + every team's score), `parts.tsx`
(avatar with emoji fallback, CSS), `Lab.tsx` (`/dev/round/newcomers`: bots that guess wrong sometimes, type Sarah
variants, then clear the stage).
