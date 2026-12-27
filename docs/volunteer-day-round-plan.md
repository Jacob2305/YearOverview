# Round plan: Volunteer Day (the needy garden)

Build the `volunteer-day` round for our youth group party game. A whole team tends one shared 5x5 garden, live, each on their own phone. Trees keep demanding things. Nobody can keep up alone, so the team has to shout and split the work. It should start calm and end in panic.

**First:** read the current project and the other round plans. Reuse `RoundNet` and shared helpers if they exist, or build small reusable versions if not. Tell me your plan and anything unclear before coding.

## Rules

1. Everyone on a team sees and taps the **same garden**. There are no fixed roles.
2. Controls are taps only, no joystick. Pick a tool at the bottom, then tap a plot.
3. Plant a seed in any empty plot. As it grows, it asks for things.
4. Give it the right thing within **5 seconds**, or it dies.
5. A dead tree becomes a stump for 2 seconds, then the plot is empty and can be planted again.
6. A fully grown tree has **10 fruits**. Each tap picks one, by anyone, with any tool selected. Each fruit is a point.
7. A fully picked tree stays as a happy finished tree and needs nothing else.
8. The round ends after **3 minutes**, or early when all 25 plots are finished trees.

Teams choose their own difficulty. Planting 3 trees is safe, planting 15 is greedy and chaotic.

## Tools

Six large buttons in one row along the bottom. Each has an icon, a short label and its own shape.

| Tool | Use it when | What it does |
|---|---|---|
| Seed | Plot is empty | Plants a tree |
| Water | Water drop bubble | One tap |
| Fertilizer | Fertilizer bag bubble | One tap |
| Swatter | One big fly is circling | Two taps, by one person or two |
| Spray | A swarm covers the tree | One tap. Also clears swarms on plots directly beside it |
| Glove | Weeds beside the tree | One tap pulls them out |

- Each player's selected tool is their own and does not affect teammates.
- **Wrong tool:** the tree shakes its head and that player cannot act for half a second. This stops people from spamming.
- Picking fruit never causes a wrong-tool penalty.

## Tree life

`empty -> seed -> sprout -> young tree -> big tree -> fruiting -> finished`

- About 30 seconds of healthy growing from seed to fruit.
- Growth **pauses** while a tree is waiting for something.
- Each tree makes about 5 requests while growing. First is always water. Sprouts mostly want water and get flies. Bigger trees also want fertilizer and get swarms.
- Only one request at a time per tree. A shrinking ring shows the time left, with a shake and red flash for the last 2 seconds.
- **Weeds are separate**, so a tree can have a request and weeds at once. Weeds stop growth, and kill the tree if left for 10 seconds.
- Fruiting trees are safe: no requests, bugs or weeds.

## Getting crazier

- **First 30 seconds:** water and flies only, with 7 seconds to respond.
- **30 seconds to 2 minutes:** everything unlocked, 5 seconds to respond.
- **Last minute:** "RUSH HOUR". Requests come faster, but trees also grow faster.
- **Bigger teams get more requests.** Use a multiplier for 2, 3, 4, 5 and 6 players, so everyone stays busy.

A tree's rules are set by when each request appears, so a time limit never changes halfway through.

## Score

- 1 point per fruit, so up to 10 per tree
- 3 bonus points for fully picking a tree
- All 25 finished: 25 bonus points, plus 1 per 2 seconds left
- Dead trees cost nothing beyond the lost time

Convert to the main game's 0-100 score using an editable target for each team size, capped at 100. Starting guess for 4 players: 120 points. I will tune this after playtesting.

The results screen shows points, trees finished, trees lost, and playful awards for each team, such as "Most watering" and "Fastest swatter". The host screen shows each team's live points, trees growing and trees lost.

## Settings

All of these go in `content.ts`: grid size, round length, growth time, response times, phase times, request mix per stage, weed rate, player multipliers, fruit count, points, targets, wrong-tool delay and all text.

## Keeping it in sync

This round has a lot of fast tapping, so **do not store the garden as one big object**. Everyone would fight over it.

- Store **each plot separately**, so taps on different trees never conflict.
- Write the rules as pure functions: `settle(plot, now)` and `applyAction(plot, action, now)`. No Firebase, React or canvas inside.
- Each action is a transaction on **one plot**. Show it on the player's own phone right away, then correct it if it fails. Spray does a separate transaction per affected plot.
- **Do not send timers or growth.** Save times, such as when it was planted and when the last request was met, and calculate the rest from the server clock. Every phone should get the same answer.
- Requests and weeds are decided from the round seed, the plot number, and how many times the plot has been planted. No phone is in charge, so nothing breaks if someone leaves.
- Each action includes which planting and which request it was for. If two people water at once, the second does nothing and gets **no penalty**. It must never count toward the next request.
- **Lag grace:** a tap made before the deadline counts if it arrives up to 400 ms late. Trees only visibly die after that.
- **Fruit:** group a player's quick taps into one update about every 200 ms. The total for a tree can never go past 10.
- Pausing the game pauses every tree.

```ts
interface Plot {
  planting: number;            // goes up each time this plot is replanted
  plantedAt: number | null;
  requestsMet: { index: number; at: number }[];
  swats: number;
  weedsPulled: { index: number; at: number }[];
  fruitPicked: number;
  lastAction?: { by: string; tool: string; at: number };
}
```

This shape is a starting point. Change it if you find something simpler, and tell me why.

`RoundNet` needs this, in the real and fake versions:

```ts
updateShared<T>(key: string, fn: (current: T | null) => T | undefined): Promise<{ ok: boolean; value: T }>;
```

## Look and feel

- Bright, silly garden with original trees that have big expressive faces: happy, thirsty, annoyed, panicking. Draw everything from scratch. Do not copy art, characters or sounds from an existing game.
- The grid, top bar and tools must fit on a 375px wide phone without scrolling, including short iPhones with the browser bars showing. Plots are about 65-70px.
- Requests must be readable at a glance: large icons with different **shapes**, never only color.
- When a teammate does something, show their color and tool icon on that plot for a moment. This is how you know someone already has it.
- Fruit pops off with a satisfying bounce and "+1".
- Before the round, show a 20 second picture guide matching each request to its tool.
- Sound is optional, and the game must make sense while muted.

## Performance

- Load with a dynamic import, and preload it during the previous results screen.
- One animation loop for all plots. No separate timers for each tree.
- Clean up every loop, listener and sound on exit.
- Block scrolling and double-tap zoom. Fast tapping with several fingers must work.

## Files

```
src/rounds/09-volunteer-day/
  index.ts      Game.tsx      README.md
  content.ts    # every number and text I might tune
  logic/        # settle, applyAction, request schedule, scoring + tests
  render/       # garden, trees, bugs, tools
  sync.ts       # uses RoundNet only
```

This folder must not import Firebase or another round.

## Tests

- A tree's full life, from seed to finished
- Every request with the right and wrong tool
- Dying at the deadline, and surviving a tap inside the lag grace
- Two players meeting the same request at once
- A late tap on an old request or a tree that was replanted
- Swatting shared between two players
- Weeds and a request at the same time
- Many players picking one tree never gives more than 10 fruits
- A plot untouched for a long time still gives the right result
- Pausing and resuming
- Two phones with the same data always calculate the same garden
- The round ends early only when all 25 are finished

`/dev/round/volunteer-day` needs: 0-5 bots with adjustable skill, player count, a time speed slider, fake lag, buttons to force any request or grow all trees, a "trees cannot die" mode, and a view of one plot's live data.

## Build order

Stop after each step, tell me how to test it, and wait for my OK.

1. Garden rules and tests only, no graphics.
2. Solo version on a phone with seed, water, growth, death and fruit.
3. All tools, bugs, weeds and the three phases.
4. Multiplayer with bots and fake lag, then Firebase with 3-4 real phones.
5. Scoring, results and host screen.
6. Tree faces, sounds, polish and balancing.
