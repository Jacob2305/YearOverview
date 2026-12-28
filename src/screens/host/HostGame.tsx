// The host screen while teams play at their own pace: every team on the
// 2026 track, a card per team (step, phase, timer, progress, ready taps,
// controls), the scoreboard and room-wide controls.
import { useState } from 'react';
import { overviewConfig } from '../../config/overview.config';
import {
  actingLeader, activeTeamIds, allTeamsDone, buildAddTime, buildEndGame, buildEndNow,
  buildPause, buildPauseAll, buildReplayRound, buildResume, buildResumeAll, buildSkipRound,
  buildTeamNext, leaderStarted, membersOfTeam, playMsForRoom, readyCount, teamTaps,
  timeLeftMs, type Fb, type Room, type Updates,
} from '../../core/room';
import type { PlannedRound } from '../../core/plan';
import { serverNow, useServerNow } from '../../core/timer';
import { Countdown, Scoreboard, TeamBadge, useTotals } from '../shared';
import { HostTrack } from '../Track';
import { hostApply, RoomTools, TeamTools } from './HostTools';

const PHASE_LABEL: Record<string, string> = {
  trail: '🗺️ On the trail', intro: '✋ Reading the instructions', playing: '🎮 Playing', results: '🏁 Results', done: '✅ Finished the year',
};

export function HostGame({ fb, code, room, plan }: { fb: Fb; code: string; room: Room; plan: PlannedRound[] }) {
  const now = useServerNow(fb.db);
  const s = room.state;
  const apply = (u: Updates | null) => hostApply(fb, code, u);
  const active = activeTeamIds(room);
  const allDone = allTeamsDone(room);

  const endGame = () => {
    if (allDone || confirm('Not every team has finished every stop. End the game and show the final scores and the Year Overview now?')) apply(buildEndGame());
  };

  return (
    <div style={{ display: 'grid', gap: 16 }}>
      <HostTrack
        plan={plan}
        teams={active.map((t) => ({ id: t, info: room.teams[t], ts: room.teamState[t] }))}
      />

      {s.paused && <div className="card pop" style={{ fontSize: 28, fontWeight: 900, textAlign: 'center', background: 'var(--sun)' }}>⏸ Everything is paused</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(300px, 360px)', gap: 16, alignItems: 'start' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(330px, 1fr))', gap: 14 }}>
          {active.map((t) => <TeamCard key={t} fb={fb} code={code} room={room} plan={plan} teamId={t} now={now} />)}
        </div>
        <div className="card" style={{ display: 'grid', gap: 10, background: '#fffaf0' }}>
          <h2 style={{ margin: 0, fontSize: 26 }}>🏆 Scores so far</h2>
          <Scoreboard room={room} plan={plan} />
        </div>
      </div>

      {/* Room-wide controls */}
      <div className="card" style={{ display: 'grid', gap: 10 }}>
        <div className="row">
          {s.paused
            ? <button onClick={() => apply(buildResumeAll(room, serverNow(fb.db)))}>▶ Resume all</button>
            : <button onClick={() => apply(buildPauseAll(room, serverNow(fb.db)))}>⏸ Pause all</button>}
          <button className="secondary" onClick={() => apply({ 'state/soundOff': !s.soundOff })}>
            {s.soundOff ? '🔊 Allow sound' : '🔇 Stop all sound'}
          </button>
          <label className="row" style={{ gap: 6 }} title="Off: teams only move on when you press their buttons">
            <input type="checkbox" checked={s.autoAdvance} onChange={(e) => apply({ 'state/autoAdvance': e.target.checked })} style={{ width: 24, height: 24, minHeight: 0 }} />
            Auto-advance
          </label>
          <button onClick={endGame} style={{ fontSize: 22, marginLeft: 'auto' }}>🏆 End game: scores + Year Overview{allDone ? '' : '…'}</button>
        </div>
        <RoomTools fb={fb} code={code} room={room} />
      </div>
    </div>
  );
}

/** "5 min", "7.5 min" or "45 s". */
function aboutTime(ms: number): string {
  if (ms < 90_000) return `${Math.round(ms / 1000)} s`;
  return `${Math.round(ms / 30_000) / 2} min`;
}

/** "📱 7/9 phones ready for the next round" (they downloaded its code). */
export function NextRoundReady({ room, next, label = 'the next round' }: { room: Room; next?: PlannedRound; label?: string }) {
  if (!next) return null;
  const { ready, total } = readyCount(room, next.slot.id);
  return <div className="muted" style={{ fontSize: 22, textAlign: 'center' }}>📱 {ready}/{total} phones ready for {label}</div>;
}

/** One team: where it is, what it is doing, and the host's buttons for it. */
function TeamCard({ fb, code, room, plan, teamId: t, now }: {
  fb: Fb; code: string; room: Room; plan: PlannedRound[]; teamId: string; now: number;
}) {
  const { totals } = useTotals(room, plan);
  const [toolsOpen, setToolsOpen] = useState(false);
  const apply = (u: Updates | null) => hostApply(fb, code, u);
  const confirmThen = (msg: string, fn: () => void) => () => { if (confirm(msg)) fn(); };
  const ts = room.teamState[t];
  const r = ts && ts.phase !== 'done' ? plan[ts.roundIndex] : undefined;
  const sub = r ? room.subs[r.slot.id]?.[t] : undefined;
  const members = membersOfTeam(room, t);
  const online = members.filter((m) => m.connected).length;
  const holder = room.players[room.holders[t]];
  const taps = teamTaps(room, t);
  const hasTimer = ts?.endsAt != null;
  const paused = ts?.pausedLeftMs != null;
  const progress = sub?.done ? 100 : sub?.progress ?? 0;
  const name = room.teams[t].name;
  const leaderId = actingLeader(room, t);
  const leaderName = leaderId ? room.players[leaderId]?.name : undefined;

  return (
    // With its tools open the card takes a whole row.
    <div className="card" style={{ borderColor: room.teams[t].color, borderWidth: 6, display: 'grid', gap: 8, alignContent: 'start', gridColumn: toolsOpen ? '1 / -1' : undefined }}>
      <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
        <TeamBadge team={room.teams[t]} />
        <strong style={{ fontSize: 22, whiteSpace: 'nowrap' }}>{totals[t]} pts</strong>
      </div>
      <div className="row" style={{ flexWrap: 'nowrap', gap: 10 }}>
        {r && overviewConfig.rounds[r.slot.id]?.gallery && (
          // The stop's display picture (hidden if the file is missing).
          <img
            key={r.slot.id} src={overviewConfig.rounds[r.slot.id].photo} alt="" decoding="async"
            onError={(e) => { e.currentTarget.style.display = 'none'; }}
            style={{ width: 72, height: 54, objectFit: 'cover', objectPosition: overviewConfig.rounds[r.slot.id].focus ?? overviewConfig.focus, borderRadius: 10, border: '2px solid var(--ink)', flex: 'none' }}
          />
        )}
        <div style={{ fontWeight: 800, fontSize: 19 }}>
          {ts?.phase === 'done' ? '🏁 All stops done' : r ? `Stop ${ts!.roundIndex + 1}/${plan.length}: ${r.slot.stop}${r.slot.side ? ' (side stop)' : ''}` : 'Not started'}
        </div>
      </div>
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span style={{ fontSize: 20 }}>{PHASE_LABEL[ts?.phase ?? ''] ?? ''}{ts?.skipped ? ' (skipped)' : ''}</span>
        {hasTimer && (r?.untimed
          ? <span className="muted" style={{ fontWeight: 800 }}>{paused ? '⏸ Paused' : '⏱ No timer'}</span>
          : <Countdown ms={timeLeftMs(ts, now)} paused={paused} size={28} />)}
      </div>

      {ts?.phase === 'trail' && (
        <div style={{ fontSize: 18 }}>
          {leaderName
            ? <>👑 Waiting for <strong>{leaderName}</strong> to start {r?.slot.stop}{leaderStarted(room, t) ? ' · ✅ tapped' : ''}</>
            : '📵 nobody online: press Start now'}
        </div>
      )}
      {ts?.phase === 'results' && (
        <div style={{ fontSize: 18 }}>
          {leaderName ? <>👑 Waiting for <strong>{leaderName}</strong> to go back to the map</> : '📵 nobody online: press Move on'}
        </div>
      )}
      {ts?.phase === 'intro' && (
        <div style={{ fontSize: 18 }}>
          ✋ Ready: <strong>{taps.ready}/{taps.total}</strong>{taps.othersReady && leaderName ? <> · 👑 waiting for <strong>{leaderName}</strong> to start</> : ''}
          {taps.total === 0 && ' · 📵 nobody online'}
          {taps.waitingFor.length > 0 && <span className="muted"> · waiting for {taps.waitingFor.join(', ')}</span>}
          {ts.phase === 'intro' && r?.def.playMsFor && !r.untimed && <div className="muted">⏱ about {aboutTime(playMsForRoom(room, r))}</div>}
        </div>
      )}
      {ts?.phase === 'playing' && (
        <>
          <div style={{ fontSize: 18 }}>
            {r?.def.everyonePlays
              ? <>👥 {online}/{members.length} phones playing</>
              : <>📱 {holder?.name ?? '—'}{holder?.connected === false && ' 📵'}</>}
          </div>
          <div className={sub?.done ? 'progress done' : 'progress'}>
            <div style={{ width: `${progress}%` }} />
          </div>
          <div style={{ fontWeight: 800 }}>{sub?.done ? `✅ Finished · ${sub.score} pts` : `⏳ ${sub?.note ?? 'Playing…'}`}</div>
        </>
      )}
      {ts?.phase === 'results' && !ts.skipped && <div>🎯 This round: <strong>{sub?.score ?? 0} pts</strong>{sub?.detail ? ` · ${sub.detail}` : ''}</div>}
      {ts?.phase === 'done' && <div style={{ fontWeight: 900, fontSize: 20 }}>⏳ Waiting for the other teams</div>}

      {/* per-team buttons */}
      <div className="row host-tools" style={{ gap: 6, marginTop: 2 }}>
        {(ts?.phase === 'trail' || ts?.phase === 'intro') && (
          <button title="Don't wait for the leader / everyone's I'm ready" onClick={() => apply(buildTeamNext(room, plan, t, serverNow(fb.db)))}>
            ▶ Start now{ts.phase === 'intro' ? ' (skip waiting)' : ''}
          </button>
        )}
        {ts?.phase === 'results' && (
          <button title="Don't wait for the leader" onClick={() => apply(buildTeamNext(room, plan, t, serverNow(fb.db)))}>⏭ Move on (skip waiting)</button>
        )}
        {hasTimer && (paused
          ? <button className="secondary" onClick={() => apply(buildResume(room, t, serverNow(fb.db)))}>▶ Resume</button>
          : <button className="secondary" onClick={() => apply(buildPause(room, t, serverNow(fb.db)))}>⏸ Pause</button>)}
        {hasTimer && !r?.untimed && <button className="secondary" onClick={() => apply(buildAddTime(room, t, 30_000))}>➕ 30 s</button>}
        {ts?.phase === 'playing' && (
          <button className="secondary" onClick={confirmThen(`End ${name}'s round now? Their phones will report their scores.`, () => apply(buildEndNow(t, serverNow(fb.db))))}>⏹ End now</button>
        )}
        {(ts?.phase === 'trail' || ts?.phase === 'intro' || ts?.phase === 'playing') && (
          <button className="secondary" onClick={confirmThen(`Skip this round for ${name}? No points for it.`, () => apply(buildSkipRound(room, t)))}>⤼ Skip</button>
        )}
        {(ts?.phase === 'intro' || ts?.phase === 'playing' || ts?.phase === 'results') && (
          <button className="secondary" onClick={confirmThen(`Replay this round for ${name} from the start? Its score will be cleared.`, () => apply(buildReplayRound(room, plan, t)))}>↻ Replay</button>
        )}
        <button className={toolsOpen ? '' : 'secondary'} onClick={() => setToolsOpen(!toolsOpen)} aria-expanded={toolsOpen}>
          🛠 Host tools {toolsOpen ? '▴' : '▾'}
        </button>
      </div>
      {toolsOpen && <TeamTools fb={fb} code={code} room={room} plan={plan} teamId={t} />}
    </div>
  );
}
