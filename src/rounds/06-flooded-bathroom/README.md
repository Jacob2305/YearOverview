# Round 06: The Flooded Bathroom (bonus)
Whack-a-mole on a 3x4 grid of pipes: tap 💦 leaks to plug them (🔧 "plugged!"); 💥 ×2 leaks need two taps. Leaks get faster and bigger over time (seeded).
Every open leak raises the water (with a floating 🦆); with no leaks open it drains. Reaching the top = FLOOD: water resets to half and costs `floodPenalty`.
Score = clamp(round(100 x pluggedPoints / targetPoints - floods x floodPenalty)). Runs the full time.
Tweak in `content.ts`: grid size, emoji/text, points, `targetPoints`, spawn speeds, big-leak chance, rise/drain rates, danger line.
