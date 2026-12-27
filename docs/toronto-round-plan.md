# Round plan: Toronto, August (Hebrews word hints)

Build the `toronto` round for our youth group party game. One person holds the phone on their forehead with the screen facing out. Their team sees the word and gives spoken hints. **There is no acting.** The holder guesses as many as possible in one minute, then the next person goes.

Words come mostly from the book of Hebrews, since the Toronto conference theme was Christ as the Apostle and High Priest. Every answer is a familiar word or a short phrase, so nobody needs to be a Bible expert.

**First:** read the current project and the other round plans. Reuse `RoundNet` and shared helpers if they exist. Tell me your plan and anything unclear before coding.

## Rules

1. Everyone gets **one turn as the guesser**. Each turn is **60 seconds**.
2. The team gives hints out loud. Anyone can shout, all at once. Example for "Anchor": "It keeps a boat from floating away!"
3. **Not allowed:** saying any part of the word, spelling it, rhyming, or translating it into another language. If someone slips, the judge passes the card.
4. Got it: next word. Stuck: pass. Passing costs nothing except about 1 second.
5. A team never sees the same word twice in a game.

All teams play at the same time. The number of turns equals the size of the **largest team**. In smaller teams, some people go twice, starting from the front of the order. Scores use the average per turn, so team size does not matter.

**Length:** 60 seconds per turn plus about 12 seconds to pass the role along. A team of 4 takes about 5 minutes and a team of 6 about 7. Keep `turnSeconds` editable and show the host the total length before starting.

## Turn flow

1. **Get ready (12s):** every phone says "Emily is guessing! Next up: Josh".
2. **Guesser's phone:** tap "I'm ready", then "Put it on your forehead, screen facing your team".
3. **3, 2, 1, go.** All teams start together, using the server clock.
4. **60 seconds** of play, with beeps for the last 5.
5. **Recap (part of the next 12s):** the words from that turn, marked got or passed.

If the timer ends in the middle of a word, allow 1 extra second to mark it correct.

## Three ways to mark a word

All three do the same thing. Build the buttons first, so the round never depends on tilt.

**1. A teammate's buttons (main method)**
The **next person up** is the judge. Their phone shows large **GOT IT** and **PASS** buttons, plus the word. Only one judge, so people do not press twice. An **Undo** button fixes the last mistake.

**2. Tilt (bonus, on the guesser's phone)**
Tilt the screen **down to the floor** for correct, **up to the ceiling** for pass.

**3. Tapping the guesser's phone (backup)**
The screen is split into two large halves. Used when a team has no judge, such as in solo testing.

Every action includes the turn and card number, so if the tilt and the judge both fire on one card, only the first counts.

## How tilt should work

- iPhones only allow motion after a tap, and only on HTTPS. Call `DeviceMotionEvent.requestPermission()` directly inside the "I'm ready" tap. Android usually needs no prompt. Check support before using it.
- If it is denied or missing, continue with buttons and show a small note to the team. Never block the turn.
- Use `accelerationIncludingGravity.z`. When the phone is upright on a forehead, z is near 0, whether it is held sideways or upright. Tilting to the floor or ceiling pushes z strongly one way or the other.
- Phones disagree about which direction is positive, so **calibrate**: before the countdown, say "Tilt down once to test". That direction becomes "correct". If nothing is detected in 5 seconds, use buttons only.
- Starting numbers, all editable: trigger when `|z| > 7` for 120 ms. The phone must come back to `|z| < 3.5` before it can trigger again. Ignore everything for 700 ms after a trigger. Ignore the first second of the turn.
- Smooth the readings lightly, so shaking and laughing do not trigger it.
- Remove the motion listener at the end of every turn.

## What each phone shows

| Who | Screen |
|---|---|
| Guesser | The word, huge, plus the timer. Full green flash for correct, orange for pass, with a check or arrow symbol |
| Judge | The word, GOT IT, PASS, Undo, timer |
| Other teammates | The word and timer, so people at the back can see it |
| Host screen | Timer, turn number, live score per team. **Never the words** |

- The word must fit on one or two lines and be readable from 10 feet away.
- Work with the phone held sideways or upright. iPhones cannot lock rotation from a website, so rotate the content ourselves when needed.
- Vibrate where supported. Play a different sound for correct and pass. The sounds are optional.
- Keep the screen awake during a turn.

## Different words for each team

Teams are in the same room and will hear each other. So **do not give teams the same words at the same time**. Give each team its own shuffled order from the round seed, but mix the categories evenly, so no team gets all Bible words or all trip words.

If a team uses every word, bring back the ones they passed, reshuffled.

## Score

- Every word is worth 1 point.
- Convert the team's **average points per turn** to the main game's 0-100. Starting target: 10 per turn = 100, capped. Keep it editable, since talking is fast and this may be too low.
- The results screen shows team totals, the best single turn, and the funniest stat, such as "Most passed word".
- End with a small card: "Consider Jesus, the Apostle and High Priest" (Hebrews 3:1).

## Word list

Put this in `content.ts`. Each word has `text`, `category`, and an optional `ref` for the recap. I will edit this list, so keep it easy to read, with a one-line on/off setting for each category.

**Things**

Angel, Baby, Milk, Bread, Sword, Anchor, Crown, Throne, Rain, Thorns, Lamp, Table, Curtain, Tent, Goat, Bull, Sheep, Lion, Fire, Mountain, Trumpet, Stars, Sand, Boat, Bones, Tears, Footstool, Gate, City, Cloud, Storm, Earthquake, Cave, Desert, Prison, Wedding, Money, Fruit, Scroll, Water, Oil, Blood, Cross, Altar, House, Robe

**People**

Jesus, Moses, Abraham, Sarah, Noah, Jacob, Esau, Isaac, Joseph, Joshua, Samuel, David, Samson, Gideon, Rahab, Aaron, Timothy, Cain, Abel, Pharaoh, Shepherd, King, Judge, Builder, Spies, Stranger, The devil

**Ideas**

Faith, Hope, Love, Promise, Rest, Prayer, Obey, Forgive, Grace, Mercy, Sin, Heaven, Worship, Patience, Temptation, Kingdom, Sacrifice, Blessing

**Short phrases**

High Priest, Apostle, Noah's ark, Red Sea, Walls of Jericho, Promised Land, Ten Commandments, Ark of the Covenant, Word of God, Solid food, Running a race, Weak knees, Drifting away, Two-edged sword, Never leave you, Drawing near, Brotherly love

**Toronto trip**

CN Tower, Maple syrup, Poutine, Moose, Beaver, Raccoon, Hockey, Passport, Border, Bus ride, Bathroom stop, Hotel, Curfew, Hiking, Riddles, Group photo, Getting lost, Suitcase, Snacks, Roommate

Rules for the list:

- One to three words each. If a middle schooler who joined last month could not guess it from hints, leave it out.
- Do not add verse references you have not checked. Leave `ref` empty if unsure.
- Warn in development about duplicates, or if there are fewer than 20 words per turn in total for the largest team.
- Several names match people in our group, such as Jacob, Samuel, Joshua, Timothy and Isaac. That is on purpose. "He's sitting right there!" is a fair hint.

## Keeping it in sync

- The current turn, countdown and timer come from the **server clock**, not each phone.
- Store little for each team: current turn, current card, and each card's result. Save the result with a transaction that checks the turn and card number.
- The next word appears immediately on the phone that acted, and on the others as soon as it arrives.
- If the guesser disconnects, teammates still see the word and the judge keeps scoring. If the judge disconnects, the next teammate becomes judge.
- "Skip my turn" lets a shy player hand the turn to someone else, without making a fuss.
- Pausing stops the timer for everyone.

## Files

```
src/rounds/07-toronto/
  index.ts      Game.tsx      README.md
  content.ts    # words, turn length, scoring, tilt numbers, all text
  logic/        # turn order, decks, scoring + tests
  tilt.ts       # motion permission, calibration, detection. No game rules inside
  screens/      # guesser, judge, teammate, recap
  sync.ts       # uses RoundNet only
```

This folder must not import Firebase or another round. Load it with a dynamic import, preload it during the previous results screen, and clean up all listeners, sounds and timers on exit.

## Tests

- Everyone gets a turn, with even and uneven teams of 2 to 6
- A team never repeats a word
- Two teams do not get the same order
- Judge and tilt firing together count once
- Undo restores the right card and score
- A late action from the previous turn is ignored
- Tilt detection with recorded sample data: down, up, shaking, slow drift, and both positive and negative directions
- Averages are fair for different team sizes

`/dev/round/toronto` needs: a view of all three screens side by side, player count, a short-turn setting, a word list browser, and a **tilt test page** showing the live z value, the current state and triggers. I will open that one on real phones.

## Build order

Stop after each step, tell me how to test it, and wait for my OK.

1. Decks, turn order and scoring, with tests.
2. Solo version with tap buttons.
3. Tilt, using the test page on a real iPhone and a real Android over HTTPS.
4. Judge and teammate phones, then a real test with 3-4 people.
5. Host screen, recap, results, sounds and polish.
