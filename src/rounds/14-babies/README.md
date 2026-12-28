# Babies (side stop, May–June)

A plain, short side stop off the main road. The question: **"Who are the babies that joined us this year?"**

- Two boxes side by side: **left = Cedar, right = Elliot**. Each has a photo, its own text box and a **Check** button,
  and is checked on its own. Case, spaces and punctuation are ignored, and one wrong/missing/extra letter is OK
  for names of 4+ letters (`typoMinLength`). Accepted spellings: `accept` in `content.ts` (Elliot/Elliott/Eliot/Eliott).
- **💡 Hint** button under each box (`hint` per baby in `content.ts`): tapping it shows that baby's hint in place of the
  button (Cedar: "Type of wood in 2 Samuel 5:11", Elliot: "root name Elijah/Elisha"). Free (no points off), per phone
  (not shared), and gone once the box is answered.
- Wrong → "❌ Not quite, try again!" under that box. Typing the other baby's name says "That's the other baby!".
- Photos (git-ignored, in `public/private-photos/`): `cedar_1.jpg` / `elliot_1.jpg` before; once a box is right its
  photo switches to `cedar_2.png` / `elliot_2.png` with a ✓, the name and who named it. A missing file shows a
  "📷 TODO" card with the file name.
- **Everyone plays, answers shared by the team**: any phone can answer either box. A right answer is saved once for the
  team (`b-cedar`, `b-elliot`, value `{ by: name }`), so every phone sees the photo switch at once.
- When both are named: "🎉 Welcome, Cedar and Elliot!" and a big **Clear stage → back to the road** button. Each player
  taps it (`c-<player id>`); the round ends when every online teammate has, or at the time cap. The core then goes back to the road.
- Score: 50 per baby named (`pointsPerBaby`), nothing off for wrong tries. Time up = partial score.
  Host card note: "1/2 babies", then "Clearing 2/4".
- No sound.

Files: `content.ts` (all text, names, photos, points), `logic.ts` (matching, team status, score; tested in
`logic.test.ts`), `Game.tsx`, `ResultView.tsx` (both "after" photos + every team's score), `parts.tsx` (photo with
fallback, CSS), `Lab.tsx` (`/dev/round/babies`: bots that guess wrong sometimes, then right, then clear the stage).
