# CLAUDE.md: context and progress for CBM Youth 2026 Year in Review

Read this first when continuing work on another machine.

## What this is
A phone party game for a church youth group (many players are minors). The host runs `/host` on a TV or laptop, and players join at `/play` with a 4-letter room code and a first name (no accounts). Teams play 12 short minigame rounds about 2026, about 3.5 minutes each. The whole game is about 52 minutes. 8 "letter" rounds give every team a letter whatever their score. At the end, teams unscramble the letters into **EBENEZER**, followed by "Thus far the LORD has helped us" (1 Samuel 7:12) and a fun title for every team.

The full original spec is the owner's first message. Key rules are summarised below.

## Hard rules from the owner (do not break)
- **Everything is separate.** Each round lives in `src/rounds/NN-id/` and may import ONLY `react`, `../types`, `../../ui/*` and files in its own folder. `src/rounds/isolation.test.ts` enforces this.
- Rounds know nothing about teams, Firebase or the scoreboard. They get `RoundProps` and call `onFinish({score 0-100, detail})` exactly once. On time-up they report their partial score.
- Team logic (`src/core/teams`) knows nothing about specific rounds.
- All text, names, photos, answers, timers and difficulty live in config (`src/config/*`, each round's `content.ts`), not in components.
- `src/rounds/registry.ts` is the ONLY file that lists rounds. A disabled or missing round must not break anything.
- Content about real people: NEVER invent facts, names or photos. Use `TODO:` placeholders. Real photos go in `public/private-photos/` (git-ignored). Collect first names only. The site is noindex.
- Phone-first (375px portrait), tap targets ≥48px, text ≥16px, touch dragging only (no tilt), never rely on color alone, original art only (CSS/SVG/emoji), sound off.
- Keep code simple and readable: the owner edits it themselves.
- Owner wants work done in phases and wants subagents used for isolated work (e.g. one subagent per round folder).

## Stack
React 19 + Vite + TypeScript, Firebase Realtime Database + anonymous auth + Hosting, Firebase Emulator for local dev, Vitest.
- `firebase-tools` is pinned to **15.40.0** because v16 needs Java 25 and the main laptop has Java 24. If the new machine has Java 25+, upgrading is fine.

## Commands
```bash
npm install
npm run emulators     # terminal 1: local Firebase (auth :9099, db :9000, UI :4000)
npm run dev           # terminal 2: http://localhost:5173 (also on LAN for phones)
npm test              # fast pure-logic tests (60 tests)
npm run test:rules    # database rules + full room flow against the emulator (8 tests)
npm run build         # production build (dev routes are stripped)
npm run deploy        # build + firebase deploy (needs .env.local + firebase login + .firebaserc)
```
Dev tools (dev build only): `/dev` (all rounds), `/dev/round/:id` (play one round alone: restart, time slider, seed, time-up, teammate and result views), `/dev/teams` (team playground, no Firebase), `/dev/simulate` (full room on the emulator with bots, fake phones in iframes via `/play?code=X&dev=Name`, timers ×0.15).

## Architecture map
- `src/config/game.config.ts`: round order, on/off, `playMs`, letters, map stop labels, final word/verse/titles, `submitGraceMs`, `devTimerFactor`. In dev, a red banner and console error appear if the enabled rounds' letters don't spell the word (`checkConfig` in `core/plan.ts`).
- `src/config/teams.config.ts`: target size 4, min 2, team names/colors/symbols, `passCountsAsTurn: false`.
- `src/rounds/types.ts`: the round contract. `ResultView` also receives `seed` (added so escape-room can show the code).
- `src/ui/`: shared kit for rounds: `rng.ts` (seeded), `hooks.ts` (useTimeUp, useFinishOnce, useAnimationFrame, useProgress), `GameSurface.tsx` (blocks scroll/zoom).
- `src/core/teams/`: shuffle, team count, moves, late joiners, holder rotation (fewest turns, then longest ago, then join order; offline skipped), pass. Pure + tests.
- `src/core/scoring/`: totals (clamped 0-100 per round + manual adjust), ranking with ties, fun titles. Pure + tests.
- `src/core/plan.ts`: config + registry → playable plan; letters so far.
- `src/core/room/`: `types.ts` (DB shape), `logic.ts` (PURE builders returning multi-path updates: start round, next phase, skip, replay, pause/resume, +30s, end now, set holder, pass, move player), `api.ts` (all Firebase reads/writes, `useRoom`, presence via onDisconnect), `firebase.ts` (emulator in dev using `window.location.hostname` so LAN phones work), `useHostEngine.ts` (host-only loop: auto-advance on timers, early finish when all teams done, process pass requests, auto-assign late joiners).
- `src/core/timer/serverTime.ts`: server time offset, so countdowns match across phones.
- `src/screens/host/`: HostScreen (create/resume room, delete room), HostLobby (code + QR, make teams, click-to-move), HostGame (road trip map, timer, team progress, results with ResultView + scoreboard, all host controls, team admin), HostFinal (final status + reveal), RoadTripMap (SVG).
- `src/screens/player/`: PlayerScreen (join + auto-rejoin from localStorage), PlayerGameView (per phase), PlayerRound (holder runs Game, sends progress ≤1/s + final score; PassButton with confirm), FinalPuzzle (drag or tap-two to swap tiles).
- `database.rules.json`: players write only their own entry; submissions only by the team's current holder while phase=playing for the current round, score 0-100; pass requests only for own team; final only in final phase, once; everything else host-only.

### DB shape: `rooms/{CODE}`
`meta{hostUid,createdAt,seed,timerFactor}`, `state{phase,roundIndex,roundId,attempt,endsAt,pausedLeftMs,durationMs,skipped,autoAdvance}`, `players/{uid}{name,joinedAt,connected}`, `teams/{tN}`, `assign/{uid}:tN`, `holders/{tN}:uid`, `turns/{uid}{count,last}`, `passed`, `passReq/{tN}`, `subs/{roundId}/{tN}{by,at,progress,score,detail,done}`, `adjust/{tN}`, `final/{tN}`.
Phases: lobby → (intro → playing → results) × rounds → final → end. Round seed = `${meta.seed}:${roundId}:${attempt}`.

## Rounds (all built and registered)
| # | folder | type | notes / owner TODOs |
|---|---|---|---|
| 1 | 01-tang-yuan | L N | catch falling tang yuan, dodge items |
| 2 | 02-ywc | L E | zoom-out photo quiz; TODO real YWC photos and answers (emoji placeholders now) |
| 3 | 03-fnbs-dash | B | 3-lane runner, story clock 7:00 → arrive by 7:45 |
| 4 | 04-baby-photos | B | match baby → current photo + name; TODO names and photos (matching accessory emoji make placeholders winnable) |
| 5 | 05-senior-sendoff | L R | spell Mahlah/Elijah/Tim/Aidan from scrambled tiles, then META words; TODO clues, photos, message for Jin and Cissy |
| 6 | 06-flooded-bathroom | B | whack-a-leak, rising water |
| 7 | 07-toronto | L B | charades, 40 general clues; TODO trip-specific clues |
| 8 | 08-beach-day | L E | polyomino cooler packing, solvable by construction |
| 9 | 09-volunteer-day | L Z | plant and water trees |
| 10 | 10-hike | L E | dark maze; teammates see the full map (TeammateView). Mazes shrunk to 5x7 / 6x8 / 7x10 |
| 11 | 11-escape-room | L E | 4 on-screen puzzles → 4-digit code, hints cost points |
| 12 | 12-new-faces | B | guess the newcomer from 3 facts; TODO names, photos, facts |

## Progress (as of 2026-12-21)
- Phase 1 (setup, contract, /dev, tang-yuan): **done**.
- Phase 2 (team logic + tests + /dev/teams): **done**.
- Phase 3 (rooms, host, player, timers, scoring, reconnect): **code done**. The rules/flow integration test passes on the emulator. Room creation was verified in headless Chrome after fixing two bugs (double anonymous sign-in under StrictMode; `useRoom` returning a stale `null` for a new code). **Not yet tested:** a full `/dev/simulate` run to the end (it was interrupted) and real phones (iPhone Safari + Android Chrome), including refresh/lock reconnect, pass, and wake lock.
- Phases 4 and 6 (all 11 other rounds): **built by subagents**. Each loads in headless Chromium at `/dev/round/:id`, takes input, and reports a score at time-up with no runtime errors. Gameplay tuning has not been playtested (speeds, targets, difficulty).
- Phase 5 (final puzzle + road trip map): **built**, not yet seen end-to-end.
- Phase 7: database rules **done and tested**. Deploy steps are in `README.md` and the host checklist is in `HOST_CHECKLIST.md`. **Remaining:** real deploy (needs the owner's Firebase project), polish after playtesting.

## Next steps
1. `npm run emulators` + `npm run dev`, open `/dev/simulate`, create a room, add bots, Make teams, Start, and watch it run to the end. Fix anything that breaks.
2. Test with real phones on the same Wi-Fi (use the Network URL from Vite; the emulator is reached at the same hostname, so ports 9000 and 9099 must be reachable).
3. Owner fills in the `TODO:` content in each round's `content.ts` and puts photos in `public/private-photos/`.
4. Tune each round at `/dev/round/:id`.
5. Create the Firebase project, add `.env.local` from `.env.example` and `.firebaserc`, then `npm run deploy`.

## Known gaps / ideas
- No favicon (harmless 404 in the console).
- Flooded-bathroom: if a seeded leak spot is busy, the leak moves to the next free spot, so teams can see slightly different leaks.
- Final puzzle: solving gives no bonus points (not in the spec).
- Host must keep `/host` open: it runs the timers and processes passes (`useHostEngine`).
