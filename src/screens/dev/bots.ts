// Fake players for /dev/simulate. Each bot has its own Firebase identity,
// joins the room, and plays like a (very) average teenager: it follows its
// TEAM's step (teams play at their own pace), starts the next stop on the
// trail when it is the team's acting leader, taps "I'm ready" (the leader's tap is its Start) and
// "Back to the map" after a short think, and plays when holding the phone.
import { onValue, ref } from 'firebase/database';
import {
  actingLeader, getFb, joinRoom, normalizeRoom, requestPass, setGo, stepKey, submitRound, teamOf, type Room,
} from '../../core/room';

export interface Bot { name: string; uid: string; stop: () => void; pass: () => void; status: () => string }

export async function startBot(code: string, name: string, log: (msg: string) => void): Promise<Bot> {
  const fb = getFb(`bot-${name}`, true);
  const uid = await joinRoom(fb, code, name);
  let room: Room | null = null;
  let status = 'joined';
  const timers: ReturnType<typeof setTimeout>[] = [];
  let handledKey = '';
  let tapKey = '';
  // Slow bots make teams drift apart (so you can see teams in different rounds).
  const slowness = 0.5 + Math.random() * 2;

  const unsub = onValue(ref(fb.db, `rooms/${code}`), (snap) => {
    room = normalizeRoom(snap.val());
    if (!room || room.state.phase !== 'game') { status = room?.state.phase ?? 'gone'; return; }
    const teamId = teamOf(room, uid);
    if (!teamId) { status = 'no team'; return; }
    const ts = room.teamState[teamId];
    if (!ts) return;

    // Trail: only the acting leader starts the stop. "I'm ready" / "Continue":
    // everyone. Tap after a short think.
    const key = stepKey(ts);
    const mayTap = ts.phase !== 'trail' || actingLeader(room, teamId) === uid;
    if (key && mayTap && room.go[uid] !== key && tapKey !== key) {
      tapKey = key;
      status = ts.phase === 'trail' ? `👑 starting ${ts.roundId}` : ts.phase === 'intro' ? `reading ${ts.roundId}` : `results ${ts.roundId}`;
      timers.push(setTimeout(() => setGo(fb.db, code, uid, key).catch(() => {}), (600 + Math.random() * 1500) * slowness));
      return;
    }

    // Holding the phone during a round: report progress, then a random score.
    if (ts.phase === 'playing' && room.holders[teamId] === uid && ts.roundId) {
      const playKey = `${ts.roundId}:${ts.attempt}:${uid}`;
      if (handledKey === playKey || room.subs[ts.roundId]?.[teamId]?.done) return;
      handledKey = playKey;
      status = `playing ${ts.roundId}`;
      // (Rounds with no timer get a long safety cap: bots don't play longer than 40 s.)
      const total = Math.min(ts.durationMs, 40_000) * Math.min(0.95, (0.2 + Math.random() * 0.4) * slowness);
      const roundId = ts.roundId;
      [0.33, 0.66].forEach((f) => timers.push(setTimeout(() => {
        submitRound(fb.db, code, roundId, teamId, { by: uid, at: Date.now(), progress: Math.round(f * 100), note: `bot ${Math.round(f * 100)}%` }).catch(() => {});
      }, total * f)));
      timers.push(setTimeout(() => {
        const score = Math.round(20 + Math.random() * 80);
        submitRound(fb.db, code, roundId, teamId, { by: uid, at: Date.now(), progress: 100, score, done: true, detail: 'bot score' })
          .then(() => { status = `finished ${roundId} (${score})`; log(`🤖 ${name} scored ${score} on ${roundId}`); })
          .catch((e) => log(`🤖 ${name} could not submit: ${e.message ?? e}`));
      }, total));
    } else if (ts.phase !== 'playing') {
      status = ts.phase;
    }
  });

  return {
    name,
    uid,
    status: () => status,
    pass: () => {
      const t = room && teamOf(room, uid);
      if (t) requestPass(fb.db, code, t, uid).catch(() => {});
    },
    stop: () => { unsub(); timers.forEach(clearTimeout); },
  };
}
