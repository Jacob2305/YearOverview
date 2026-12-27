# Round plan: Do AV (November)

Build the `av-setup` round for our youth group party game. The team gets a pretend computer and must get the "Lord's Table" video meeting ready before worship starts: join the right meeting, turn on the mic and camera, change two host settings, and shut down everyone who is misbehaving. When everything is right, a big **AV IS DONE!** appears and the next stop unlocks.

This replaces the old escape room. **No passwords, codes or riddles.** It should be simple and funny, and winnable by someone who has never done AV.

**First:** read the current project and the other round plans. Reuse `RoundNet` and shared helpers if they exist. Tell me your plan and anything unclear before coding.

## Rules

1. Each team shares **one pretend computer**, live. Everyone sees the same screen on their own phone, and anyone can tap anything.
2. Time limit: 3 minutes, shown as "Worship starts in 2:41".
3. Only this goal is shown at the start: "Get the Lord's Table meeting ready. Nobody should be making noise."
4. The round ends for a team when all six requirements are true at once for 3 seconds.
5. Finished teams see "AV IS DONE!" and a live view of how other teams are doing. The next stop unlocks when all teams finish or time runs out. A team that runs out of time still moves on.

## The six requirements

1. Joined the **Lord's Table** meeting
2. Our mic is on
3. Our camera is on
4. **Mute participants upon entry** is on
5. **Participants can start video** is off
6. Every participant is muted with their camera off

If one becomes untrue again, its check mark goes away.

## Step by step

**1. Desktop**
Wallpaper, clock and icons: a browser, a trash can, and 3-4 folders. Folders open and hold harmless jokes, such as `final_FINAL_v7` or `do not touch`. No clues in them.

**2. Browser**
Opens to a blank page with a bookmarks bar:
- **Lord's Table**: correct
- **Youth Group**: bait
- One or two boring ones, such as "Weather"

Youth Group opens an empty meeting: "You are the only one here. It's not even 2 PM." Everyone sees it, and leaving takes about 3 seconds.

**3. Join page**
One big "Join meeting" button.

**4. Meeting room**
Our own tile is large. It starts dark and muted. The bottom bar has: Mic, Camera, Participants, Host Tools, Leave.
- Camera on shows **my picture** of the room (`camera.jpg`, which I will provide).
- Mic on shows a moving sound level.
- Leave asks "Are you sure? Everyone will text you."

**5. Host settings**
- **Host Tools** menu: "Mute participants upon entry"
- **Participants** panel menu: "Participants can start video"

Keep where each setting lives editable in `content.ts`, so I can match the real layout.

**6. Participants**
They arrive in waves. Tapping one, in the grid or the list, gives two large buttons: **Mute** and **Stop video**. There is no "mute everyone" shortcut, because that would end the fun.

## Participants

- About 10 for a team of 4. Scale this by team size: 8, 9, 10, 12 and 14 for 2 to 6 players.
- Use funny made-up names, never real people: "iPhone (3)", "Auntie's iPad", "Galaxy S9", "Zoom User", "Living Room TV".
- Camera scenes are simple original drawings: a ceiling, a forehead, a thumb over the lens, someone cooking, a cat.
- Noises: blender, dog, vacuum, someone on another phone call.

**How the settings matter**

- People who arrive **before** the settings are fixed may come in noisy with their camera on, and must be handled one by one.
- People who arrive **after** come in muted, with their camera off.
- While "can start video" is still on, a stopped camera may turn itself back on once, after about 6 seconds.

So a smart team fixes the settings first, and a panicking team keeps chasing people.

## The troll

One participant, "iPhone (7)", always arrives a few seconds after our mic and camera are on, whatever the settings are. They come in with camera and sound blasting.

- **Video:** an original, silly looping cartoon made for this game: a dancing teapot in sunglasses.
- **Sound:** an original, painfully catchy 6-second kazoo jingle, made in code, that loops and slowly gets louder until muted.
- Their tile grows and pushes other tiles around until dealt with.
- After being shut down, they leave and rejoin once as "iPhone (8)". If the settings are fixed, they come in silent and defeated. If not, it all happens again. Setting: `trollReturns`.

Load the video and sound from `troll/` with the file names in `content.ts`, so I can swap in a funny clip that we filmed ourselves.

The round cannot be completed until the troll and all the waves have arrived. To avoid boring waits, once a team has met requirements 1-5, send everyone who is left within 5 seconds.

## Hints

- A row of six boxes shows progress. Unfinished ones say "???".
- Every 35 seconds without progress, reveal the next box, such as "Is our camera on?"
- 25 seconds later, make the right button glow gently.
- Nobody should be stuck for more than a minute.

## Score

- **Finished:** 60, plus up to 40 for speed.
- **Not finished:** 8 for each requirement that is true when time runs out.
- The results screen shows finish times and awards, such as "Longest kazoo" and "Fell for Youth Group".
- The host screen shows each team's six boxes and timer, but not how they did it.

## Fitting a computer on a phone

- Portrait, inside a cartoon monitor that fills the width. No tiny desktop to zoom into.
- Windows open full size inside the monitor. No dragging or resizing windows.
- Single taps only. No double-click, right-click or hover.
- Buttons at least 48px, text at least 16px. Show at most 6 participant tiles at once, with noisy ones first. The rest are in the scrolling Participants list.
- Show a small ripple with the player's name wherever a teammate taps.
- Opening a menu or list is **private to each phone**, so teammates do not close each other's menus. Moving between the desktop, browser and meeting is **shared**.

## Look

- Make it an obvious cartoon parody with our own icons and names, such as "Browser" and "Vroom". No real company logos, and no copied screens.
- It must never ask for an email, a password or real camera and microphone access. Everything is pretend.
- `camera.jpg` goes in a git-ignored folder, with a placeholder if it is missing.

## Sound

- Sound matters here, so ask players to turn it up at the start. A visible "sound: ON FULL BLAST" effect makes it work on silent phones too.
- Phones only allow sound after a tap, so start it from the "Ready" button.
- Include a mute button on each phone, a safe maximum volume, and a "stop all sound" button for the host.
- All sounds stop the moment the round ends.

## Keeping it in sync

- One small shared state per team, changed with transactions through `RoundNet.updateShared`.
- Actions **set a value**, never flip it: `setMic(true)`, not `toggleMic()`. Otherwise two people tapping together cancel each other out.
- Write the rules as pure functions: `settle(state, now)`, `applyAction(state, action, now)` and `checkDone(state)`.
- Arrivals and misbehavior come from the round seed and the server clock, so every phone agrees and every team gets the same crowd.
- Save the finish time once. It must not change afterwards.
- Pausing stops the timer, arrivals and sounds.

## Files

```
src/rounds/11-av-setup/
  index.ts      Game.tsx      README.md
  content.ts    # names, noises, bookmarks, settings, timings, hints, all text
  logic/        # state, settle, applyAction, checkDone, scoring + tests
  screens/      # desktop, browser, meeting, host menus, done
  troll/        # swappable video and sound
  sync.ts       # uses RoundNet only
```

This folder must not import Firebase or another round. Load it with a dynamic import, preload it during the previous results screen, and clean up all sounds, timers and listeners on exit.

## Tests

- Full path from desktop to done
- Falling for the bait and getting back
- Doing the steps in different orders
- Two people tapping the same button at once
- Arrivals before and after each setting is fixed
- The troll with and without the settings fixed
- A requirement becoming untrue during the 3 second check
- Cannot finish before everyone has arrived
- Leaving and rejoining the meeting
- Running out of time, and pausing

`/dev/round/av-setup` needs: jump to any step, spawn a participant or the troll, fix all requirements, speed slider, fake lag, bots that tap randomly, and a view of the shared state.

## Build order

Stop after each step, tell me how to test it, and wait for my OK.

1. Rules and tests only.
2. Solo version: desktop, browser, bait, join, mic and camera.
3. Participants, both settings, the troll and the finish screen.
4. Shared computer with bots and lag, then 3-4 real phones.
5. Sounds, hints, host screen, results and polish.

## Visual revamp (2026-12-25, owner's request)

The cartoon monitor is replaced by something that looks like using a real laptop through a remote desktop. Only the look changed: the rules, the shared `pc` state, the six requirements, the troll, the sound and the syncing are the same.

- **Remote-desktop viewer:** a thin bar ("CBM-AV-LAPTOP · Remote session", green "connected" dot, zoom − / 100% / + buttons; tap the % to switch to "Fit" and back). The laptop screen is drawn at a fixed **1280×720** (`content.vm`), at true size.
- **Phones scroll around the screen:** normal one-finger scrolling in both directions (the screen area is a scroll box with `touch-action: pan-x pan-y`; the rest of the page does not move). A drag scrolls, a tap clicks. A tip "Drag to look around the screen" shows until the first scroll. When the computer moves (desktop → browser → meeting), a menu opens, or a hint glows, the view slides to show it.
- **Laptop:** wallpaper, desktop icons (This PC, Recycle Bin, Browser, the joke folders), a taskbar (start button, search, File Explorer, Browser, Vroom and Settings with "open" marks, Wi-Fi/volume/battery, clock and date), a start menu, and File Explorer windows for the folders. Windows have title bars with minimise/maximise/close.
- **Browser:** a tab in the title bar, back/forward/refresh/home, address bar, bookmarks bar, a new tab page with shortcuts, the weather and recipe pages, and the Vroom "Join Meeting" page (meeting ID and name already filled in; no passcode).
- **Vroom:** a dark meeting window with a gallery (our tile is 2×2), noisy tiles first, the troll's tile growing; the Participants panel with Mute / Stop Video on each row, "Mute All" (a joke: still no shortcut) and a "More" menu; the control bar (Mute/Unmute, Start/Stop Video with little arrows for device menus, Host Tools, Participants, Chat, Share, Record, Reactions, More, red Leave); a tile's own menu (Mute, Stop Video, Pin, Rename); a Leave dialog; a Settings dialog (General/Video/Audio with device dropdowns, test buttons, level meters).
- **Teammates** show as mouse pointers with name tags where they click.
- No real logos or product names: our own start glyph, globe "Browser" and orange "Vroom" mark, drawn in SVG.
- All new words are in `content.ts` (`vm`, `desktop`, `join`, `browserText`, `meetingText`, `pages`).
