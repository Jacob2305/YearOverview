// The host screen during a round: map, timer, team status, controls.
import { useState } from 'react';
import { teamsConfig } from '../../config/teams.config';
import { gameConfig } from '../../config/game.config';
import {
  activeTeamIds, applyUpdates, buildAddTime, buildEndNow, buildMovePlayer, buildNextPhase, buildPause,
  buildReplayRound, buildResume, buildSetHolder, buildSkipRound, membersOfTeam, playersList, roundSeed,
  teamIds, timeLeftMs, type Fb, type Room, type Updates,
} from '../../core/room';
import { roundsCompleted, type PlannedRound } from '../../core/plan';
import { serverNow, useServerNow } from '../../core/timer';
import { Countdown, LetterTile, Scoreboard, TeamBadge, useTotals } from '../shared';
import { RoadTripMap } from './RoadTripMap';

const PHASE_LABEL = { intro: '🫂 Huddle up!', playing: '🎮 Playing', results: '🏁 Results' } as Record<string, string>;

export function HostGame({ fb, code, room, plan }: { fb: Fb; code: string; room: Room; plan: PlannedRound[] }) {
  const now = useServerNow(fb.db);
  const s = room.state;
  const r = plan[s.roundIndex];
  const left = timeLeftMs(s, now);
  const paused = s.pausedLeftMs != null;
  const apply = (u: Updates | null) => applyUpdates(fb.db, code, u);
  const finalMs = gameConfig.final.solveMs * room.meta.timerFactor;
  const confirmThen = (msg: string, fn: () => void) => () => { if (confirm(msg)) fn(); };

  if (!r) return <p>Round not found. Check game.config.ts.</p>;
  const { def, slot } = r;
  const ResultView = def.ResultView;

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <RoadTripMap plan={plan} current={s.roundIndex} done={roundsCompleted(s.phase, s.roundIndex, plan.length)} />

      <div className="row" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <div className="muted" style={{ fontSize: 22 }}>
            Stop {s.roundIndex + 1} of {plan.length} · {slot.letter ? '🔤 Letter round' : '⭐ Bonus round'}
          </div>
          <h1 style={{ fontSize: 56, margin: 0 }}>{def.title}</h1>
          <div style={{ fontSize: 28, fontWeight: 800 }}>{PHASE_LABEL[s.phase]}{s.skipped && ' (skipped)'}</div>
        </div>
        <Countdown ms={left} paused={paused} size={80} />
      </div>

      {s.phase === 'intro' && (
        <div className="card pop" style={{ fontSize: 32, textAlign: 'center' }}>
          {def.instructions}
          <div style={{ fontSize: 24, marginTop: 12 }} className="muted">Find your team and huddle around the phone holder!</div>
        </div>
      )}

      {(s.phase === 'intro' || s.phase === 'playing') && <TeamStatus room={room} plan={plan} />}

      {s.phase === 'results' && (
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 1fr) minmax(300px, 1fr)', gap: 20 }}>
          <div style={{ display: 'grid', gap: 16, alignContent: 'start' }}>
            {slot.letter && (
              <div className="card pop row" style={{ fontSize: 30, fontWeight: 900, justifyContent: 'center' }}>
                Every team gets the letter <LetterTile letter={slot.letter} size={72} />
              </div>
            )}
            {ResultView && !s.skipped && <div className="card"><ResultView content={def.content} seed={roundSeed(room)} /></div>}
          </div>
          <Scoreboard room={room} plan={plan} big />
        </div>
      )}

      {/* Host controls */}
      <div className="card" style={{ display: 'grid', gap: 10 }}>
        <div className="row">
          {paused
            ? <button onClick={() => apply(buildResume(room, serverNow(fb.db)))}>▶ Resume</button>
            : <button onClick={() => apply(buildPause(room, serverNow(fb.db)))}>⏸ Pause</button>}
          <button className="secondary" onClick={() => apply(buildAddTime(room, 30_000))}>➕ 30 s</button>
          {s.phase === 'playing' && (
            <button className="secondary" onClick={confirmThen('End this round now? Phones will report their scores.', () => apply(buildEndNow(serverNow(fb.db))))}>⏹ End round now</button>
          )}
          <button className="secondary" onClick={() => apply(buildNextPhase(room, plan, serverNow(fb.db), finalMs))}>⏭ Next</button>
          {s.phase !== 'results' && (
            <button className="secondary" onClick={confirmThen('Skip this round? No points, but every team still gets the letter.', () => apply(buildSkipRound(room, plan, serverNow(fb.db))))}>⤼ Skip round</button>
          )}
          <button className="secondary" onClick={confirmThen('Replay this round from the start? Its scores will be cleared.', () => apply(buildReplayRound(room, plan, serverNow(fb.db))))}>↻ Replay round</button>
          <label className="row" style={{ gap: 6 }}>
            <input type="checkbox" checked={s.autoAdvance} onChange={(e) => apply({ 'state/autoAdvance': e.target.checked })} style={{ width: 24, height: 24, minHeight: 0 }} />
            Auto-advance
          </label>
        </div>
        <TeamAdmin fb={fb} code={code} room={room} plan={plan} />
      </div>
    </div>
  );
}

/** One card per team: who holds the phone, progress, done. */
function TeamStatus({ room, plan }: { room: Room; plan: PlannedRound[] }) {
  const roundId = room.state.roundId!;
  const { totals } = useTotals(room, plan);
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
      {activeTeamIds(room).map((t) => {
        const sub = room.subs[roundId]?.[t];
        const holder = room.players[room.holders[t]];
        const progress = sub?.done ? 100 : sub?.progress ?? 0;
        return (
          <div key={t} className="card" style={{ borderColor: room.teams[t].color, borderWidth: 6 }}>
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <TeamBadge team={room.teams[t]} />
              <strong>{totals[t]} pts</strong>
            </div>
            <div style={{ fontSize: 22, margin: '8px 0' }}>
              📱 {holder?.name ?? '—'}{holder?.connected === false && ' 📵'}
            </div>
            <div style={{ height: 18, border: '3px solid var(--ink)', borderRadius: 999, overflow: 'hidden', background: '#fff' }}>
              <div style={{ height: '100%', width: `${progress}%`, background: sub?.done ? 'var(--good)' : 'var(--sun)', transition: 'width .4s' }} />
            </div>
            <div style={{ marginTop: 6, fontWeight: 800 }}>
              {sub?.done ? `✅ Finished · ${sub.score} pts` : room.state.phase === 'playing' ? '⏳ Playing…' : '🫂 Getting ready'}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Adjust scores, change the phone holder, move players. */
function TeamAdmin({ fb, code, room, plan }: { fb: Fb; code: string; room: Room; plan: PlannedRound[] }) {
  const [open, setOpen] = useState(false);
  const { totals } = useTotals(room, plan);
  const apply = (u: Updates) => applyUpdates(fb.db, code, u);
  if (!open) return <div><button className="secondary" onClick={() => setOpen(true)}>⚙️ Teams, scores and phone holders</button></div>;

  const ids = teamIds(room);
  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div><button className="secondary" onClick={() => setOpen(false)}>Hide team tools</button></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: 12 }}>
        {ids.map((t) => {
          const members = membersOfTeam(room, t);
          const adjust = room.adjust[t] ?? 0;
          return (
            <div key={t} className="card" style={{ display: 'grid', gap: 8 }}>
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <TeamBadge team={room.teams[t]} /> <strong>{totals[t]} pts</strong>
              </div>
              <div className="row">
                Adjust ({adjust >= 0 ? '+' : ''}{adjust}):
                {[-10, -5, 5, 10].map((d) => (
                  <button key={d} className="secondary" onClick={() => apply({ [`adjust/${t}`]: adjust + d })}>{d > 0 ? '+' : ''}{d}</button>
                ))}
              </div>
              <label className="row">
                📱 Holder:
                <select
                  value={room.holders[t] ?? ''}
                  onChange={(e) => e.target.value && apply(buildSetHolder(room, t, e.target.value))}
                >
                  <option value="">—</option>
                  {members.map((m) => <option key={m.id} value={m.id}>{m.name}{m.connected ? '' : ' (offline)'}</option>)}
                </select>
              </label>
              {members.map((m) => (
                <label key={m.id} className="row" style={{ gap: 6 }}>
                  <span style={{ flex: 1 }}>{m.name}{m.connected ? '' : ' 📵'}</span>
                  <select
                    value={t}
                    aria-label={`Move ${m.name}`}
                    onChange={(e) => apply(buildMovePlayer(room, m.id, e.target.value, teamsConfig.rotation.passCountsAsTurn))}
                  >
                    {ids.map((o) => <option key={o} value={o}>{room.teams[o].symbol} {room.teams[o].name}</option>)}
                  </select>
                </label>
              ))}
            </div>
          );
        })}
      </div>
      <div className="muted">{playersList(room).length} players. Moving someone who holds a phone passes it to a teammate.</div>
    </div>
  );
}
