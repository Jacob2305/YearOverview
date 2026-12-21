# Round 04: Baby Photos (bonus)
Match baby photos (left) to the grown-up photo + name (right), `perScreen` pairs per set. Tap a baby then a person, or drag the baby onto them; numbered badges (①②③) + lines show pairs. "Check" unlocks when all are paired and marks ✓/✗.
Score = round(100 x correct / total people). Time-up counts checked sets plus correct pairs on the current screen.
Edit `content.ts`: fill in `people` (names + `/private-photos/...` paths, currently TODO placeholders), `perScreen`, `accessories`, and all on-screen text.
Empty/broken photos show 👶 / 🙂 placeholders; a baby and its grown-up wear the same accessory emoji so the placeholder version is winnable.
