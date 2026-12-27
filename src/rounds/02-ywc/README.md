# Round 02: YWC (Who do you say that I am?)
Everyone plays on their own phone, at their own pace. The round ends when every online teammate has finished both parts (no timer).

**Part 1: the theme.** "What was the theme of the conference?" Typed answers are checked loosely (case, punctuation, spaces and a few typos ignored; "Who do you say I am" also counts). Wrong: "Not quite, try again!". A 💡 Hint button appears after `hintAfterMs` or `hintAfterWrong` wrong guesses, and 👀 Show answer after `showAnswerAfterMs`. Then the answer screen shows the tagline and `public/private-photos/who.png` (git-ignored; until it exists a placeholder card is shown).

**Part 2: 4 on a Couch.** Short rules on screen: "Call someone to the empty seat. Get your team's colour to be the 4 on the couch! But the names are swapped… find out who is who, and remember it!" 10 people sit in a circle of 11 seats, alternating Red ▲ / Blue ●. The 4 seats at the top are the couch; the seat just right of the couch starts empty.
- **The 👑 leader picks the colour** for the whole team (`setOnce('colour')`, from `net.leaderId`, so an offline leader's stand-in can pick). Other phones show the buttons greyed out with "👑 X picks your team's colour", then "Your team plays Red ▲" + Start.
- **One circle per team:** people, seats and secret names come from the round seed + the team id, so every teammate has the same secret names and can help each other. Each player plays their own copy (their own moves and turns) on their own phone.
- **Secret names are never shown up front** (no memorise screen, no peek). Each turn the person just LEFT of the empty seat calls (📣 + thick outline); the player taps a secret name; whoever holds it moves into the empty seat (their token shows the called name for `moveRevealMs`, the centre says "“Name!” → X moves") and swaps secret names with the caller. Calling the caller's own name is refused (and tells you that). Players work the names out and remember them. After `giveUpAfterTurns` an "I'm stuck" button lets a player finish with partial points.
- **When done**, a player sees "👀 Still playing:" with each teammate still going (their 4 couch seats as colour + symbol, never the names, and their turns, live from their saved records) plus the team list. The round ends when every online teammate is done; then the leader takes the team back to the map.
The fewest possible turns (with perfect knowledge) is 4 for every start with the current settings (checked by a solver for 200 seeds × both teams in `logic/couch.test.ts`).

**Score** per player (team score = average): part 1 = 30 (25 with the hint, 10 with Show answer); part 2 = 70 for a win within the minimum + `freeTurns` (6: names start hidden, so some guessing is expected), then −3 per extra turn, at least 30 for any win; not won = 5 per couch seat your team holds. All weights in `content.ts` (`scoring`).

**Names** (`couch.namePool` in `content.ts`): the owner's list, first names only, initials only where two people share a first name. TODO(owner): real initials for the two Isaacs ("Isaac A"/"Isaac B" for now).

**Testing:** players cannot reshuffle. The Lab `/dev/round/ywc` (dev build only) has 🔀 Reshuffle names, a seed box, Jump to part 2, "👑 Amy (bot) is the leader" (otherwise you lead and the bots wait for your pick), bots (they answer part 1 and solve the couch with the solver, with some wrong calls by skill), put a bot offline, and a cheat panel with the secret names.

Saved progress: the team's `colour`, and one small record per player under `y-<playerId>` in the team's shared values (part 1 result, colour, seats, names, turns, minimum, couch count, done). Files: `Theme.tsx` (part 1), `Couch.tsx` (part 2), `parts.tsx` (look, team list, spectating), `logic/` (pure rules + tests), `Lab.tsx`.
