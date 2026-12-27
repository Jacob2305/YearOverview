# CBM Youth 2026: Year in Review

A phone party game. Host opens `/host` on a TV, players join at `/play`.

## Run it

```bash
npm install
npm run dev          # http://localhost:5173 (also on your LAN for phones)
npm test             # logic tests
```

## Dev tools (only in `npm run dev`, never in the production build)

- `/dev`: list of all rounds
- `/dev/round/<id>`: play one round alone, with restart, time slider and seed
- `/dev/solo`: play the whole real game alone (you are the team leader)
- `/dev/teams`: team shuffling playground
- `/dev/simulate`: full fake room on the emulator with bots

## Where to edit things

| What | Where |
|---|---|
| Round order, on/off, timers, stop names, side stops (`side: true`), end titles | `src/config/game.config.ts` |
| Months and pop-up blurbs on the trail | `src/config/track.config.ts` |
| Year Overview captions and photo paths | `src/config/overview.config.ts` |
| Team size, names, colors | `src/config/teams.config.ts` |
| Colors and fonts | `src/config/theme.ts` |
| A round's text, answers, photos, difficulty | `src/rounds/NN-id/content.ts` |
| Which rounds exist | `src/rounds/registry.ts` (the only file that lists them) |

Real photos go in `public/private-photos/` (git-ignored). Year Overview photos go in
`public/private-photos/overview/<round id>.jpg` (plus `intro.jpg` and `outro.jpg`); a missing
photo shows a "📷 Photo coming soon" card.

## Local multiplayer testing

```bash
npm run emulators   # terminal 1 (local Firebase, no account needed)
npm run dev         # terminal 2
```
Open `/host` on the laptop and `/play` on phones using the "Network" URL Vite prints (same Wi-Fi).
`/dev/simulate` runs a whole room with bots and fast timers.

## Deploy

1. Create a Firebase project. Enable **Realtime Database** and **Authentication → Anonymous**.
2. `npx firebase login` then `npx firebase use --add` (pick the project).
3. Copy `.env.example` to `.env.local` and fill in the web app config.
4. `npm run deploy` (builds, then deploys hosting + database rules).

See `HOST_CHECKLIST.md` for game day. Progress notes for developers are in `CLAUDE.md`.
