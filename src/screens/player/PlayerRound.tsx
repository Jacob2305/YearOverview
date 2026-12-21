// The phone holder's screen: runs the round's minigame and reports to Firebase.
// Rounds know nothing about this: they just get props and call onFinish.
import { useRef, useState } from 'react';
import { requestPass, submitRound, type Fb, type Room } from '../../core/room';
import type { PlannedRound } from '../../core/plan';
import { clampScore } from '../../core/scoring';
import { TeamBadge } from '../shared';

export function PlayerRound({ fb, code, uid, room, round, teamId, timeLeftMs }: {
  fb: Fb; code: string; uid: string; room: Room; round: PlannedRound; teamId: string; timeLeftMs: number;
}) {
  const s = room.state;
  const { Game } = round.def;
  const roundId = round.slot.id;
  const sub = room.subs[roundId]?.[teamId];
  const alreadyDone = sub?.done && sub.by === uid;
  const lastProgressAt = useRef(0);
  const [sent, setSent] = useState<number | null>(null);

  const onProgress = (percent: number) => {
    const t = Date.now();
    if (t - lastProgressAt.current < 1000) return; // at most once a second
    lastProgressAt.current = t;
    submitRound(fb.db, code, roundId, teamId, { by: uid, at: t, progress: percent }).catch(() => {});
  };

  const onFinish = ({ score, detail }: { score: number; detail?: string }) => {
    const clean = clampScore(score);
    setSent(clean);
    submitRound(fb.db, code, roundId, teamId, {
      by: uid, at: Date.now(), progress: 100, score: clean, done: true, ...(detail ? { detail } : {}),
    }).catch((e) => console.warn('Score not saved', e));
  };

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="row" style={{ padding: '4px 8px', gap: 6, justifyContent: 'space-between', background: 'var(--card)', borderBottom: '3px solid var(--ink)' }}>
        <TeamBadge team={room.teams[teamId]} />
        {(sent != null || alreadyDone) && <strong>✅ Sent: {sent ?? sub?.score}</strong>}
        <PassButton fb={fb} code={code} uid={uid} room={room} teamId={teamId} compact />
      </div>
      <div className="round-stage" style={{ flex: 1 }}>
        {alreadyDone ? (
          <div style={{ display: 'grid', placeItems: 'center', height: '100%', textAlign: 'center', padding: 20 }}>
            <div><div style={{ fontSize: 64 }}>✅</div><h2>Done! {sub?.score} pts</h2><p>Waiting for the other teams…</p></div>
          </div>
        ) : (
          <Game
            key={`${s.attempt}-${uid}`}
            content={round.def.content}
            seed={`${room.meta.seed}:${roundId}:${s.attempt}`}
            durationMs={s.durationMs}
            timeLeftMs={timeLeftMs}
            paused={s.pausedLeftMs != null}
            onProgress={onProgress}
            onFinish={onFinish}
          />
        )}
      </div>
    </div>
  );
}

/** "Pass to next person": for a dead phone or someone who feels shy. */
export function PassButton({ fb, code, uid, room, teamId, compact }: {
  fb: Fb; code: string; uid: string; room: Room; teamId: string; compact?: boolean;
}) {
  const holderId = room.holders[teamId];
  const holderName = room.players[holderId]?.name ?? 'the holder';
  const pending = !!room.passReq[teamId];
  if (!holderId || room.state.phase === 'results') return null;

  const started = room.state.phase === 'playing';
  const pass = () => {
    const who = holderId === uid ? 'You have' : `${holderName} has`;
    if (started && !confirm(`${who} already started. Passing restarts this round for the next person with the time that is left. Pass the phone?`)) return;
    if (!started && !confirm(holderId === uid ? 'Pass the phone to the next person?' : `Pass ${holderName}'s turn to the next person?`)) return;
    requestPass(fb.db, code, teamId, uid).catch(() => {});
  };
  return (
    <button className="secondary" onClick={pass} disabled={pending} style={compact ? { padding: '6px 10px', fontSize: 16 } : { width: '100%' }}>
      {pending ? 'Passing…' : compact ? '🔄 Pass' : '🔄 Pass to next person'}
    </button>
  );
}
