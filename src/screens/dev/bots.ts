// Fake players for /dev/simulate. Each bot has its own Firebase identity,
// joins the room, and plays like a (very) average teenager.
import { onValue, ref } from 'firebase/database';
import { getFb, joinRoom, normalizeRoom, requestPass, submitFinal, submitRound, teamOf, type Room } from '../../core/room';

export interface Bot { name: string; uid: string; stop: () => void; pass: () => void; status: () => string }

export async function startBot(code: string, name: string, log: (msg: string) => void): Promise<Bot> {
  const fb = getFb(`bot-${name}`, true);
  const uid = await joinRoom(fb, code, name);
  let room: Room | null = null;
  let status = 'joined';
  const timers: ReturnType<typeof setTimeout>[] = [];
  let handledKey = '';

  const unsub = onValue(ref(fb.db, `rooms/${code}`), (snap) => {
    room = normalizeRoom(snap.val());
    if (!room) return;
    const s = room.state;
    const teamId = teamOf(room, uid);
    if (!teamId) { status = 'no team'; return; }

    // Holding the phone during a round: report progress, then a random score.
    if (s.phase === 'playing' && room.holders[teamId] === uid && s.roundId) {
      const key = `${s.roundId}:${s.attempt}:${uid}`;
      if (handledKey === key || room.subs[s.roundId]?.[teamId]?.done) return;
      handledKey = key;
      status = `playing ${s.roundId}`;
      const total = s.durationMs * (0.3 + Math.random() * 0.6);
      const roundId = s.roundId;
      [0.33, 0.66].forEach((f) => timers.push(setTimeout(() => {
        submitRound(fb.db, code, roundId, teamId, { by: uid, at: Date.now(), progress: Math.round(f * 100) }).catch(() => {});
      }, total * f)));
      timers.push(setTimeout(() => {
        const score = Math.round(20 + Math.random() * 80);
        submitRound(fb.db, code, roundId, teamId, { by: uid, at: Date.now(), progress: 100, score, done: true, detail: 'bot score' })
          .then(() => { status = `finished ${roundId} (${score})`; log(`🤖 ${name} scored ${score} on ${roundId}`); })
          .catch((e) => log(`🤖 ${name} could not submit: ${e.message ?? e}`));
      }, total));
    } else if (s.phase === 'final' && !room.final[teamId]) {
      const key = `final:${teamId}`;
      if (handledKey === key) return;
      handledKey = key;
      status = 'solving final';
      timers.push(setTimeout(() => submitFinal(fb.db, code, teamId, uid).catch(() => {}), 2000 + Math.random() * 8000));
    } else if (s.phase !== 'playing') {
      status = s.phase;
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
