# Round 09: Volunteer Day (plant and water trees)
Tap empty plots to plant saplings (one every `plantCooldownSec`), tap trees to refill their water. Each plot has a seeded thirst level (💧 / 💧💧 / 💧💧💧) and drain speeds ramp up over time.
Healthy trees grow 🌱 → 🌿 → 🌳; at 0 water a tree wilts (🥀, grey, ✗) and needs `reviveTaps` taps to come back. The round always runs the full time.
Score = (healthy small/young trees x 1 + healthy big trees x 2) / targetPoints x 100, capped at 100.
Edit `content.ts` for grid size, cooldown, thirst levels, ramp, growth times, revive taps, scoring and all text.
