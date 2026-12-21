# Round 11: Escape Room
Open a 4-digit lock by solving four clue cards in any order: count emoji in a messy room, finish a number pattern (last digit), solve an emoji code note, and find the digit under a coffee stain by matching a verse on the wall. Every answer is on screen.
Score = 25 per solved digit, minus `hintCost` if the hint was used and `wrongPenalty` per wrong guess (min `minPerDigit`); unsolved = 0. All solved = round ends early.
Edit `content.ts` for texts, emoji, verse cards (`stain.verses`), sums, number ranges, scoring and the wrong-guess cooldown. Puzzles are seeded (`puzzles.ts`), same for every team.
Teammates see all four clues (TeammateView). ResultView shows the code; it uses `seed` if passed, else the last seed played on that device.
