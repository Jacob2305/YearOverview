# Round 11: Do AV (`av-setup`)

Each team shares **one pretend computer**, live, on every phone. Get the
"Lord's Table" Zoom meeting ready before worship starts: join the right
meeting, turn on our mic and camera, fix two host settings, and silence
everyone who is making noise. Six boxes show progress; when all six stay true
for 3 seconds, **AV IS DONE!** appears, plus a live view of the other teams.

No codes or riddles, and no real camera/microphone. Everything is pretend.
The only thing that asks for an email and password is the **Zoom app's
sign-in, a decoy** nobody can get past (any attempt: "Incorrect email or
password"). What is typed there (and in Chrome's address bar) stays in that
phone's memory only: never synced, saved, logged or sent, and wiped on
Sign In, on closing the window and when the computer moves.
`instructions.txt` (on the desktop and in Documents) lists exactly what
"done" means, with short numbered steps for each box (which button to click,
by the name the meeting shows); it is made from `content.reqs` (`rule` +
`how`), so it always matches the game.

## Files

| file | what |
|---|---|
| `content.ts` | **everything you can change**: names, noises, bookmarks (with their little icons), the laptop's files (`fs`: folders, junk files, their text, and for other files what their window shows: `pic`, `shows`, `nope`), which window each file type opens (`extOpens`), its joke line (`extNope`), the viewer windows' text (`viewer`), where each setting lives (`settingsMenu`, at the top with the six boxes and `instructions.txt`), timings, waves, crowd sizes, hints, sound volume, kazoo tune, all text, score |
| `logic/files.ts` | pure helpers for the files (find by path, folder listing, what opening a file does, every file) and the address bar (`hostOf`); tests in `logic/files.test.ts` (every file must open a window) |
| `logic/pc.ts` | the rules, pure: `createPC`, `settle(state, now)`, `applyAction(state, action, now)`, `checkDone(state)`, hints |
| `logic/scoring.ts` | score, host note, awards |
| `logic/pc.test.ts` | tests (run `npm test`) |
| `sync.ts` | one shared value `pc` per team through `RoundNet.updateShared`; tap ripples via `sendState` |
| `sound.ts` | all sound, made in code with WebAudio (capped volume) |
| `screens/Viewer.tsx` | the remote-desktop viewer: fixed-size laptop screen, scrolling/zoom on phones, teammates' pointers |
| `screens/Files.tsx` | the windows for non-text files: Photos, Media Player, PowerPoint, Word, Excel, PDF Reader, Setup (stuck at 99%, then Error 0x0000BEEF), a .zip listing, "How do you want to open this file?", and the useless drawings (`Pic`) |
| `screens/` (rest) | `Desktop` (wallpaper, icons, File Explorer, Notepad), `Taskbar` (taskbar + start menu), `Browser` (Google Chrome: tabs, address bar, bookmarks, pages, "This site can't be reached", Zoom Join page), `ZoomApp` (the Zoom app's sign-in decoy), `TypeBox` (the big on-phone typing box), `Meeting` (Zoom meeting window, gallery, Participants panel, control bar, bait meeting), `HostMenus` (menus and dialogs), `icons` (our own SVG icons), `art` (camera scenes), `parts` (styles, window/menu/dialog frames, private `Ui` state), `Screens` (intro/done/time-up) |
| `troll/` | the troll's teapot cartoon, and your own clip/sound (see `troll/README.md`) |
| `Game.tsx` | puts it together (clock, phases, private menus, sound, progress, finish) |
| `ResultView.tsx` | results: finish times, "Longest kazoo", other awards |
| `Lab.tsx`, `bots.ts` | dev test page only |

## How it looks

Like using a real laptop through a remote desktop: a thin viewer bar
("CBM-AV-LAPTOP · Remote session", zoom − / 100% / +, tap the % for "Fit"),
then the laptop screen at a fixed **1280×720** (`content.vm`). On a phone you
drag (normal scrolling, both directions) to look around it; a tap clicks.
The view slides by itself to the new window, an opened menu, or a glowing
hint. The six boxes, the hint line, the top bar and the mute button stay
outside the laptop, big. Teammates' clicks show as mouse pointers with names.
No logo files: the start glyph is ours, and the Zoom and Google Chrome icons
are our own SVG drawings in the style of Zoom/Chrome, at the owner's request
(so players recognise the apps at a glance).
Typing: tapping Chrome's address bar (or a Zoom sign-in box) opens a big
typing box on the phone, above the laptop picture (18px text, so iPhones do
not zoom in); the laptop copies what you type.

## How it plays

- **Intro (15 s):** the goal, "turn your volume UP", a wobbling "sound: ON FULL
  BLAST" speaker and an **I'm ready!** button (phones only allow sound after
  a tap). Then the computer turns on. **No timer** (the core passes
  `untimed`, the normal game): the top bar says "Get the meeting ready!",
  the taskbar clock is a plain clock from 1:50 PM (stops at 1:59), and the
  round ends when all six boxes are done. The host can always end it
  ("End now" = the time-up screen and the partial score). The hints (below)
  keep the team from getting stuck, so there is no give-up button. When the
  round is timed (old mode, `untimed` off), it is 3 minutes with
  "Worship starts in 2:41".
- **Desktop:** This PC, Recycle Bin, Google Chrome, Zoom Workplace,
  `instructions.txt` and junk folders (no clues); a taskbar and start menu
  (Chrome, Zoom, File Explorer and Notepad also open from there).
- **Zoom app (desktop/taskbar/start menu): a dead end.** A Sign in window
  (email, password, Sign In, "Join a meeting", SSO/Google/...). Every Sign In
  fails ("Incorrect email or password" + a tip to use Chrome's bookmarks);
  the other buttons say to use Chrome. Private to each phone.
- **File Explorer:** browse `content.fs` (Desktop, Documents, Downloads,
  Pictures, Videos, Music, Recycle Bin): open folders, Back, Up, the left
  list, the path bar. `.txt` files open in Notepad (read only); every other
  file opens its own useless window (`screens/Files.tsx`, chosen by
  extension in `extOpens`): pictures in Photos (a thumb over the lens, the
  ceiling, a blurry photo, a sheep in sunglasses…), videos and music in a
  Media Player whose Play only ever says "Buffering…", .ppt/.pptx as a
  half-finished slide ("Click to add title"), .doc/.xls/.pdf as read-only
  pages, .exe/.msi as Setup that climbs to 99% and then fails with
  "Error 0x0000BEEF", .zip as a list of more junk. Each window shows a joke
  line (`nope` on the file, else `extNope`). Private to each phone. Junk only: "Worship Slides 2024", "OLD do not
  delete" (three levels deep), "New folder (3)", installers in Downloads,
  "Sermon recordings", "Youth photos (TODO)", a potluck sign-up, a mic
  batteries list, a half-written announcement... No real names.
- **Google Chrome:** bookmarks Lord's Table (correct) and Youth Group (bait),
  both with the Zoom icon. Youth Group opens the same Zoom "Join Meeting"
  page (its own name and meeting ID); Join leads to an **empty meeting**:
  only our tile, "Waiting for others to join…", a rolling tumbleweed, a 🦗
  and quiet synthesized **crickets** (`sound.cricketGain`, every
  `sound.cricketEveryMs`; muted like every other sound). Nothing ever
  happens there and no box can be ticked; the hints still point to Lord's
  Table and make Leave glow. Leaving takes 3 s (`baitLeaveMs`), then Chrome's
  New Tab; Weather,
  Potluck Recipes; Church Website and Song Lyrics (can't be reached).
  Typing any address + Go/Enter shows "This site can't be reached" (with a
  blocky dinosaur) for it. Back, Home or a bookmark leaves that page.
- **Join page → meeting:** we start dark and muted. Control bar: Mute,
  Stop Video, Host Tools, Participants, Chat/Share/Record/Reactions/More (jokes
  and a Settings dialog), Leave ("Are you sure? Everyone will text you.").
- **Settings (like real Zoom):** "Mute participants upon entry" (Participants
  panel → "More ^" at its bottom) and "Allow participants to start video"
  (Host Tools, the shield in the bottom bar). Move them with `settingsMenu`;
  the steps in `instructions.txt` follow (`menuSteps`).
- **Participants** arrive in waves (8/9/10/12/14 for teams of 2-6). Before the
  settings are fixed they may come in noisy and/or with camera on; after, they
  come in quiet. While video is allowed, a stopped camera may turn itself back
  on once after 6 s. Tap a tile → its menu (**Mute** / **Stop Video**), or use
  the **Mute** / **Stop Video** buttons on each row of the Participants panel.
- **The troll** "iPhone (7)" arrives 4 s after our mic and camera are both on,
  blasting a kazoo jingle and a dancing teapot whatever the settings, and its
  tile grows. Shut it down (mute + stop video) and it rejoins once as
  "iPhone (8)": silent if the settings are fixed, otherwise blasting again
  (`trollReturns`).
- Once boxes 1-5 are true, everyone still to come arrives within 5 s.
- **Hints:** no progress for 35 s → the next box shows its question; 25 s
  later the right button glows.
- **Score:** no timer: finished = 100, however long it took; ended by the
  host first = 8 per true box. Timed (old mode): finished 60 + up to 40 for
  speed (full bonus at ≤50 s); not finished 8 per true box.

Shared: where the computer is (desktop/Chrome/meeting), Chrome's page and
everything in the meeting. Private to each phone: File Explorer, Notepad, the
Zoom sign-in, the start menu, menus, lists, the Leave check, the typing box
and the "can't be reached" page. The computer moving (desktop ↔ Chrome ↔
meeting) closes them; a new page in Chrome closes the "can't be reached" page.

## Photos and media

- Our camera picture: `public/private-photos/av-camera.jpg` (git-ignored).
  Missing → a drawn church room.
- Troll clip/sound: see `troll/README.md` (`troll.mp4`, `troll.mp3`).

## Sound

Only this round makes sound. Volume is capped by `sound.maxGain` and a
limiter. Every phone has its own 🔊/🔇 button (top right); the host's
"Stop all sound" (`muted` prop) silences all phones at once. Sound stops when
paused, when the team is done, at time-up and when the round closes. On
silent phones the tiles still show 🔊 captions and moving bars.

## How to test (build steps)

1. **Rules and tests:** `npm test` (the `11-av-setup` tests cover the full
   path, the bait, different orders, two taps at once, arrivals before/after
   each setting, the troll with/without settings and `trollReturns`, the 3 s
   hold breaking, waiting for everyone, leave + rejoin, time-up and pause).
2. **Solo:** `npm run dev` → `/dev/round/av-setup` (Lab). "Skip intro", then
   tap Google Chrome → Youth Group → Join (empty room, crickets; Leave, wait 3 s) → Lord's Table → Join →
   Unmute and Start Video (your photo or the drawn church). Tick
   "Laptop-size stage" to see the whole screen at 100%. Or `/dev/solo`, start at
   "Doing AV".
3. **Participants, settings, troll, finish:** in the Lab, wait or press
   "+ Participant" / "+ Troll"; open Host and People → ⋯ More; mute people;
   watch "AV IS DONE!". "✅ Fix all" jumps to nearly done. Tick "Rival team"
   to see the other-teams view.
4. **Shared computer:** Lab "Bots" 1-5 (they tap, with ripples and names),
   "helpful %", "Fake lag". Then a real game with 3-4 phones on the same
   Wi-Fi: all phones show the same screen; menus stay private.
5. **Decoys and junk:** tap Zoom Workplace on the desktop → type anything →
   Sign In → "Incorrect email or password". Open This PC → Documents →
   Sign-ups → potluck sign-up.txt (Notepad). Open instructions.txt. Open a
   picture (Pictures), a video (Videos, tap Play), an installer (Downloads,
   wait 8 s for the error), a .pptx (final_FINAL_v7) and a .zip. In
   Chrome tap the address bar, type anything, Go → "This site can't be
   reached"; then a bookmark still works.
6. **Sound, hints, host, results:** turn sound up, tap I'm ready, join the
   meeting (noises, kazoo getting louder until the troll is muted). Lab
   "🔇 Muted (host stop)" button = the host's Stop all sound. Wait 35 s
   without progress to see a hint, 25 s more for the glow. "Host sees" shows
   the host note (✅✅⬜… + time so far; time left when timed). "No timer" (on by default) = the normal game; "End now (host)" = the host's End now. Results show finish times and awards.
