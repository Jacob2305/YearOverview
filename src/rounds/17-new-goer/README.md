# "N̶e̶w̶c̶o̶m̶e̶r̶" - New Goer! (side stop, September, after Volunteer Day)

Just for fun: **no points** (score is always 0). Every player does it on their own phone, at their own pace.

1. **"Who left CBM this year? To go to the unknown land of DC?"** One text box + **Check**. Accepted: **Phillip**,
   **Philip**, **Phil** (`accept` in `content.ts`); case, spaces and punctuation are ignored, and 1 wrong/missing/extra
   letter is OK on Phillip only (`typoOk`). Wrong → "❌ Not quite, try again!" (shake). After 3 wrong tries
   (`tellMeAfter`) a **💡 Tell me!** button shows: it says "It's Phillip!" and moves on, so nobody is stuck.
   Right → "✅ Phillip!" for 1.5 s (`rightMs`).
2. **"Do you miss him?"** Two big buttons, **Yes** and **No**.
3. Either way the photo `yes.jpg` (git-ignored, `public/private-photos/`) with the line for the answer:
   - Yes: "He misses you too (probably?). But maybe not as much as her 🤡"
   - No: "dw, he only thinks of her now, not us 🤡"

   A missing photo shows a "📷 Photo coming soon" card instead (never a broken image).
4. A big **Done** button. Then "Waiting for your team… (2/4 done)" with every name and ✅ / ⏳; the photo and the line stay.

Each player saves a small record under `p-<player id>` in the team's shared values (`net.updateShared`): wrong tries,
answered (or told), Yes/No, Done. So a reload resumes on the same screen. The round ends when every **online** teammate
tapped Done (offline players who never started don't count, and an offline player who started doesn't hold the team
up), or when the host ends it (result so far). Result: score 0, detail "3/4 answered". Host card note: "2/4 done".

Results screen: "No points, just for funzies 🤡" and each team's "N/M answered" (no photo: everyone just saw it).

Files: `content.ts` (all text, answers, photo, timings), `logic.ts` (matching, records, who is done, result; tested in
`logic.test.ts`), `Game.tsx`, `ResultView.tsx`, `parts.tsx` (photo with placeholder, waiting line, CSS),
`Lab.tsx` (`/dev/round/new-goer`: bots that guess, sometimes need Tell me!, pick Yes/No and tap Done; host End now).
No sound.
