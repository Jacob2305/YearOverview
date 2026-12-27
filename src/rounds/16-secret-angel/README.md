# Secret Angel (side stop, December, the very last stop)

A short, fun last side stop. The question: **"Who graciously hosted Secret Angel?"**

- One text box + **Check**, shared by the team: any phone can answer, and once it is right it is right for everyone
  (shared value `named`, `{ by: name }`). Accepted: **Samuel**, **Sam**, **Unc** (`accept` in `content.ts`); case,
  spaces and punctuation are ignored, and 1 wrong/missing/extra letter is OK for Samuel only (`typoOk`). "Uncle" does not count.
  Wrong → "❌ Not quite, try again!".
- When right, every phone shows `unc.jpg` (git-ignored, `public/private-photos/`) full width with **"Appreciate you, Unc :)"**.
  Pixel-art "deal with it" sunglasses (an SVG of squares, `PIXELS` in `parts.tsx`) spin in slowly from off the left edge (`flyMs` 3.5 s,
  `spins` 2) and land on the face of the person in the white sweater leaning on the piano.
- Where they land: `glasses` in `content.ts` = `{ x, y, width, rotate }`, x/y = centre of the glasses in % of the photo
  box, width in % of the photo width, rotate in degrees (negative = tilted counter-clockwise, to match the head resting on
  the hand). Because they are percentages, it works at any phone width. Tune with the sliders at `/dev/round/secret-angel`
  ("Glasses position"), then copy the printed line into `content.ts`.
- If the photo is missing: a "📷 TODO: unc.jpg" card, and the glasses spin into its middle (`glassesNoPhoto`).
- `buttonDelayMs` (3 s) after the glasses land, a big **Complete overview** button shows. Each player taps it
  (`d-<player id>`); the round ends when every online teammate has, or at the time cap. Since this is the last stop, the
  core then goes to the team's end screen and the Year Overview.
- Score: 100 for naming the host (`points`), nothing off for wrong tries. Time up = partial score (0 or 100).
  Host card note: "Thinking…", then "Named!", then "Finishing 1/3".
- Results screen: the photo with the glasses already on, the caption, and each team's score.
- No sound.

Files: `content.ts` (all text, answers, photo, glasses position, timings, points), `logic.ts` (matching, team status,
score; tested in `logic.test.ts`), `Game.tsx`, `ResultView.tsx`, `parts.tsx` (pixel glasses, photo with glasses, CSS),
`Lab.tsx` (`/dev/round/secret-angel`: bots that guess wrong sometimes, then right, then tap Complete overview; plus the
glasses-position sliders).
