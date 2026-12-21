# Round 01: Catch the Tang Yuan
Drag the bowl left/right to catch falling tang yuan (sweet rice balls) and dodge silly wrong items; falls speed up over time.
Score = clean catch points / (targetCatches x pointsPerCatch) x 100, clamped 0-100. Wrong items cost `penaltyPerWrong` and shake the bowl.
Edit `content.ts` to change the title, instructions, good/wrong items, points, penalty, speeds, spawn rate, bowl and item size.
Game logic is in `Game.tsx`; spawns are seeded so every team sees the same sequence.
