Shared UI kit. Rounds may import from here and from rounds/types.ts only.
Nothing in here knows about a specific round, teams or Firebase.
- rng.ts: seeded random (same seed => same game for every team)
- hooks.ts: useTimeUp, useFinishOnce, useAnimationFrame, useProgress
- GameSurface.tsx: full-screen wrapper that blocks scroll/zoom
- fakeNet.ts: in-memory RoundNet with bots, lag and dropped messages (for /dev test pages)
- lazy.ts: lazyWithPreload, so each round's code downloads only when needed
