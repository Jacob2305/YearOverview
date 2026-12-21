# Round 12: New Faces (bonus)
Guess the newcomer from 3 fun facts revealed one at a time (auto every `clueEverySec`, or tap "Next clue"); pick from name buttons any time. After each answer a "Welcome, NAME! 👋" card shows for `welcomeSec`.
Points per question: `pointsByClue` (3/2/1), wrong or no answer = 0. Score = round(100 x points / (3 x newcomers)).
Edit `content.ts`: fill in `newcomers` (names, `/private-photos/...` photo paths, facts — all TODO placeholders now), optional `decoyNames`, `choicesPerQuestion`, timings and all text.
Order and choices are seeded; missing photos show an emoji face.
