# Host checklist (one page)

## The day before
- [ ] All `TODO:` content filled in (search the project for `TODO:`). Photos in `public/private-photos/`, Year Overview photos and captions in `public/private-photos/overview/` and `src/config/overview.config.ts`.
- [ ] Each round tried at `/dev/round/<id>`.
- [ ] Deployed (`npm run deploy`) and opened the live site on one iPhone and one Android phone.

## Setup (10 min before)
- [ ] Laptop on the TV, browser full screen, open `/host`, click **Create a room**.
- [ ] Wi-Fi password on the wall. Phones charged (dead phone? use **Pass to next person**).
- [ ] Players scan the QR code or go to `/play` and type the code. First names only.

## Teams
- [ ] Wait for everyone, then **Make teams** (aims for 4 per team; uneven is fine).
- [ ] Move people: click a name, then click a team. Late joiners go to the smallest team automatically.
- [ ] Team leaders 👑: the first to join each team leads unless you click a name and press **👑 Make leader**. The leader starts each stop for the team.
- [ ] **Start the trip!**

## During the game (every team goes at its own pace)
- Each team moves along the 2026 trail by itself. Between rounds the phones show the trail (the main menu): anyone can tap a stop to read about it (done stops show the team's points; later stops are 🔒 locked). The team's 👑 leader taps **Start** on the next stop, then every phone shows the instructions and an **I'm ready** button; the round starts when every connected teammate has tapped it. After the round they see their result and everyone taps **Continue** to go back to the trail. If the leader is offline, the next connected teammate leads.
- Baby Photos and New Faces are side stops (drawn off the main road) but still required, in their normal order.
- The big screen shows every team on the trail and a card per team (stop, what they are doing, timer, who they are waiting for).
- Per team: **Start now** (the leader is not starting the stop, or someone is not tapping I'm ready), **Move on** (stuck on results), **Pause** / **+30 s** / **End now** / **Skip** (no points) / **Replay**.
- Whole room: **Pause all** / **Resume all**, **Stop all sound**. Untick **Auto-advance** to move teams only with their buttons.
- **🛠 Host tools** on each team card and **🛠 Room tools** under the room buttons: see *When something goes wrong* below.
- A phone dropped out? It reconnects on refresh and lands on its team's step. Or a teammate taps **Pass to next person**. A team with nobody online waits: use its buttons.

## When something goes wrong
Every risky button asks first. Open a team's **🛠 Host tools** (on its card) or **🛠 Room tools** (under Pause all).
- **Team stuck waiting for taps**: **▶ Start now (skip waiting)** / **⏭ Move on (skip waiting)** on the card. Offline (📵) phones are never waited for.
- **Who is holding things up?** Host tools → Members: 🟢/📵, each player's last tap (✅ = counts now) and which stop their phone has loaded.
- **Ghost player** (phone died but still shows online): **📵 Mark offline**. A phone that is really on comes back online by itself.
- **A round broke**: type a score 0-100 next to *Round broken? Give* → **✅ Mark done → next stop**.
- **Team on the wrong stop**: pick a stop in **Send to** → **🗺️ Put on the trail there** (earlier stops count as done, scores kept) or **▶ Start it now** (straight to its instructions). Pick *Finish* to mark the team done.
- **Stuck in instructions, a round or results**: **↩ Back to the trail (this stop)** (earlier scores kept) or **↻ Restart round** (fresh start, score cleared).
- **Team marked finished by mistake**: **↩ Un-finish (back to the last stop)**.
- **Wrong score**: Host tools → Scores: type a new score for any stop → **Save** (✕ clears it). Bonus/penalty points: type a number → **Save**, or −5 / +5.
- **Players**: ✏️ Rename, 👑 Make leader, 📱 Make holder, **Move to…** another team, 🚫 Remove (their phone says "You were removed by the host"; they can join again with the code).
- **Teams** (Room tools): ➕ Add an empty team (then move people onto it), ✏️ Rename, 🗑 Delete an empty team.
- **Rounds too long/short**: Room tools → **Round length** (×0.5 … ×1.5), for rounds that start from now on. Running timers: the team's ⏸ / ➕ 30 s.
- **Ended the game too early**: **↩ Reopen game** on the final scores screen (everything kept).
- **Start over with the same people**: Room tools → **↺ Reset room to lobby** (players and teams stay, all scores and progress are erased).

## Finale
- [ ] A team that finishes every stop sees its total and rank on its phones and waits for the other teams.
- [ ] When every team is done, the final scores (with a title for every team) appear by themselves; or click **🏆 End game: scores + Year Overview**.
- [ ] Click **📖 Year Overview** and go through the slides (**Next** / **Prev**, arrow keys, or tick **Auto**). Phones show the same recap as a scroll.
- [ ] Afterwards: **🗑 Delete room** (removes names and scores).
