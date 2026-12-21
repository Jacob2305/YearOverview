# Round 03: FNBS Dash (bonus)
Three-lane runner: tap the left/right half (or swipe) to dodge homework, traffic and the DELAYED subway on the way to Friday Night Bible Study. Pickups: green light (-1 min) and scooter (speed boost).
The on-screen clock is a story clock (7:00 PM start) driven by distance and hits, not the real timer. A clean run takes `runMinutes` (26); each hit adds `hitPenaltyMin`.
Score on arrival: by 7:30 = 100, 7:45 = 60, 8:00+ = 40 (linear between). Real time runs out first: 40 x progress. Ends early on arrival.
Tweak in `content.ts`: items/emoji/labels, clock knobs, `totalDistance` + speeds (real play length, ~60-80 s for a good player), obstacle gaps/double-lane chance, scoring thresholds.
