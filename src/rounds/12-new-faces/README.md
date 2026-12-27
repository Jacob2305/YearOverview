# Round 12: New Faces (side stop)

Everyone plays on their own phone, at their own pace. The round ends when every online teammate is done, or at the time cap.

**Part 1: the question.** "Which newcomer joined YG this February?" Players type a name. Right answers are in `answers` ("Daniel", "Daniel W"). Case, spaces and punctuation don't matter, and `maxTypos` (1) small typos are allowed (`logic/answer.ts`). A wrong answer shows "Not quite, try again!". **💡 Hint** shows `/private-photos/tung-tung.jpeg` full width (or a "📷 TODO" placeholder if the file is missing) (free: the question gives no points, so everyone can look). After `giveUpAfterWrong` wrong guesses a "Tell me!" button appears. The right answer shows "Welcome, Daniel! 🎉", then Continue to bowling.

**Part 2: Tung Tung bowling.** A lane in simple perspective with 10 pins. Each pin is the Tung Tung character cut out of the same photo at runtime (`pinCut.outline` in `content.ts`: log, head, face, arms and legs, without the bat, the background or the caption). No image files are generated. Without the photo, pins are drawn wooden pins with a 😀.
- Controls: pull the ball back and let go, like a slingshot (or swipe up). The drag angle aims and the drag length sets the speed. A dashed arrow shows the aim while dragging.
- Up to 2 balls per frame. A strike or spare finishes the bowling. Otherwise the player may try another frame, up to `maxFrames` (3), and the best frame counts.
- Easy mode: until the ball reaches the pins it curves gently toward the pocket (ball 1) or the front standing pin (ball 2) (`lane.curve`). Pins are bigger than real ones (`pinRadius`), and the aim is forgiving (`aimScale`, `maxAngle`).
- Physics: `logic/bowling.ts` is pure and runs at a fixed time step (1/240 s), so it is deterministic. It handles the ball, circle-circle hits, pin-to-pin chain reactions, side walls, the gutter and the pit. `playSpeed` (0.7) only slows the animation down.
- Ease, from the simulation in `logic/bowling.test.ts` (random drag within ±25°, random power 30-100%): about 74% clear on the first frame (40% strikes), 93% within 2 frames and 99% within 3. Even sloppy ±45° aim clears about 79% within 2 frames.

**Score per player (0-100):** all from bowling. Part 1 gives no points (hint and "Tell me!" are free). Part 2 = strike 100, spare 85, otherwise `openPerPin` (8) per pin of the best frame (9 pins = 72, still below a spare). Team score = the average of the players who played or are online.

**Saved progress:** each player writes `p-<id>` in the team's shared values: `{n, v, h, s, g, f, k, p}` = name, version, hint used, solved, gave up, frames bowled, best frame kind and pins (`logic/progress.ts`). A reload resumes. A frame is saved only when it ends, so reloading mid-frame restarts that frame. Finished players see "Waiting for teammates (2/4 done)" and can "Bowl for fun" (practice frames do not change the score).

**Results:** `onFinish` stats are `{strikes, spares, players, done, hints}`, with awards "🎳 Strike! Name" and "✨ Spare: Name". The progress note on the host is "2/4 done". ResultView ranks teams with 🎳 strikes and ✨ spares.

**Lab** (`/dev/round/new-faces`): you plus 0-5 bots, "Jump to bowling", 10 s before the cap, offline toggles, lag, "pretend the photo is missing", and a **pin cut-out preview**. The preview draws the outline over the full photo. Click the photo to read a point, edit the outline in the box to see the cut-out live, then copy it into `content.ts`.

Files: `content.ts` (all text and settings), `Game.tsx` (flow), `Lane.tsx` (canvas lane, gesture, drawing), `pinArt.ts` (cut-out + fallback pin), `parts.tsx` (styles, hint modal, team list), `logic/` (pure + tests), `ResultView.tsx`, `Lab.tsx`.
