# Round 08: Beach Day (Pack the Cooler)
**Everyone plays, one cooler per player.** Each player packs their own cooler on their own phone: drag snack pieces (1-5 cell shapes, each with an emoji + pattern + outline) from the tray into the grid until every square is full. Tap a piece to turn it 90°; the ↻ Turn / ⇋ Flip buttons under the cooler turn or mirror the last piece you touched (highlighted). Every cooler can be solved with turns alone; flipping only gives more ways. Drag a placed piece off the cooler to take it out.

**Spectating:** the strip at the top shows every teammate (You / name + "8/20", ✓ packed, ⏭ skipped). Tap a teammate to watch their cooler live (read-only) and call out tips; "🧊 My cooler" goes back. After packing, "Cooler packed!" shows for `celebrateSec`, then the phone switches to a teammate who is still packing.

**Always solvable:** each cooler is cut into pieces first (`makeCooler` in `logic.ts`, seeded by the round seed + the player's id, so every phone can draw every teammate's cooler), then the pieces are shuffled and randomly turned. `logic.test.ts` checks 6,500 generated coolers (4x4, 5x4, 5x5, 6x5) with an independent brute-force solver (`solve`) that only turns pieces and does not know the cut.

**Saved progress:** each player's cooler is a shared value `c-<player id>` (`CoolerRecord`: piece turns/places, done 0/1/2, squares filled), so a reloaded phone picks up where it left off.

**End + score:** no timer (`untimed`). The round ends when every online teammate has packed their cooler (no skip button since 2026-12-27; the host can End now). Team score = squares filled in all the team's coolers / all their squares (offline players who never started do not count). Host End now = the partial score.

**Lab** (`/dev/round/beach-day`): you + 0-5 bots that pack their own coolers one snack every few seconds (using the solver), offline toggles, Host End now, and the solver's answer for your cooler.

Edit `content.ts` for the cooler size (`cooler`), piece size mix, piece looks and all on-screen text.
