// "🛠 Host tools": everything the host needs to fix things during a real game.
// TeamTools sits inside a team's card (collapsed by default), RoomTools under
// the room-wide controls. Every button calls a pure builder from
// core/room/logic.ts and asks first when it throws something away.
import { useEffect, useState } from 'react';
import { teamsConfig } from '../../config/teams.config';
import {
  applyUpdates, buildAddTeam, buildBackToTrail, buildDeleteTeam, buildKickPlayer, buildMarkDone, buildMarkOffline,
  buildMovePlayer, buildRenamePlayer, buildRenameTeam, buildReopenGame, buildReplayRound, buildSendToStop,
  buildSetAdjust, buildSetHolder, buildSetLeader, buildSetRoundScore, buildSetTimerFactor, buildStartStopNow,
  countedSubs, membersOfTeam, playerStatus, playersList, resetRoomToLobby, stopStatus, teamIds, teamLeader, teamOf,
  type Fb, type Room, type Updates,
} from '../../core/room';
import { holdEngine } from '../../core/room/useHostEngine';
import type { PlannedRound } from '../../core/plan';
import { serverNow } from '../../core/timer';
import { crown, TeamBadge } from '../shared';

/** Apply a host change. The engine waits a moment so it never undoes it from old data. */
export function hostApply(fb: Fb, code: string, u: Updates | null) {
  holdEngine();
  return applyUpdates(fb.db, code, u).catch((e) => { console.error(e); alert(`That did not work: ${e}`); });
}

const ask = (msg: string) => window.confirm(msg);

/** "62" from an input, clamped to 0-100 (or null if empty / not a number). */
function readScore(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? Math.max(0, Math.min(100, Math.round(n))) : null;
}

const section: React.CSSProperties = { display: 'grid', gap: 8, padding: 12, border: '2px solid var(--ink)', borderRadius: 14, background: '#fffaf0' };
const h3: React.CSSProperties = { margin: 0, fontSize: 20 };
const numInput: React.CSSProperties = { width: 90, fontSize: 18 };

// ---------- per team ----------

export function TeamTools({ fb, code, room, plan, teamId: t }: {
  fb: Fb; code: string; room: Room; plan: PlannedRound[]; teamId: string;
}) {
  const apply = (u: Updates | null) => hostApply(fb, code, u);
  const ts = room.teamState[t];
  const name = room.teams[t].name;
  const here = ts ? Math.min(ts.roundIndex, plan.length) : 0;
  const [target, setTarget] = useState(String(here));
  useEffect(() => setTarget(String(here)), [here]); // follow the team when it moves
  const [doneScore, setDoneScore] = useState('');
  const current = ts && ts.phase !== 'done' ? plan[ts.roundIndex] : undefined;
  const targetIndex = Number(target);
  const targetName = targetIndex >= plan.length ? 'the finish (all done)' : plan[targetIndex]?.slot.stop;

  return (
    // Three groups side by side on a laptop (Team, Members, Scores).
    <div style={{ display: 'grid', gap: 10, gridTemplateColumns: 'repeat(auto-fit, minmax(340px, 1fr))', alignItems: 'start' }}>
      {/* ----- Team: where it is on the trail ----- */}
      <div style={section}>
        <h3 style={h3}>🗺️ Team: where {name} is</h3>
        <label className="row" style={{ gap: 8 }}>
          Send to:
          <select value={target} onChange={(e) => setTarget(e.target.value)} style={{ fontSize: 17, maxWidth: '100%' }}>
            {plan.map((r, i) => {
              const st = stopStatus(ts, i);
              const icon = i === here && ts?.phase !== 'done' ? '📍' : st === 'done' ? '✓' : '🔒';
              return <option key={r.slot.id} value={i}>{icon} {i + 1}. {r.slot.stop}</option>;
            })}
            <option value={plan.length}>🏁 Finish (all done)</option>
          </select>
        </label>
        <div className="row" style={{ gap: 8 }}>
          <button
            className="secondary"
            onClick={() => ask(`Put ${name} on the trail at ${targetName}? Stops before it count as done (scores kept); the leader starts it.`)
              && apply(buildSendToStop(room, plan, t, targetIndex))}
          >🗺️ Put on the trail there</button>
          {targetIndex < plan.length && (
            <button
              className="secondary"
              onClick={() => ask(`Start ${targetName} for ${name} right now (its instructions screen)?`)
                && apply(buildStartStopNow(room, plan, t, targetIndex))}
            >▶ Start it now</button>
          )}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {ts?.phase === 'done' ? (
            <button
              className="secondary"
              onClick={() => ask(`${name} is marked finished. Send them back to the trail at their last stop?`) && apply(buildBackToTrail(room, plan, t))}
            >↩ Un-finish (back to the last stop)</button>
          ) : ts && ts.phase !== 'trail' ? (
            <button
              className="secondary"
              onClick={() => ask(`Send ${name} back to the trail at ${current?.slot.stop}? This try is dropped; earlier scores are kept.`) && apply(buildBackToTrail(room, plan, t))}
            >↩ Back to the trail (this stop)</button>
          ) : null}
          {ts && (ts.phase === 'intro' || ts.phase === 'playing' || ts.phase === 'results') && (
            <button
              className="secondary"
              onClick={() => ask(`Restart ${current?.slot.stop} for ${name} from its instructions? Its score is cleared.`) && apply(buildReplayRound(room, plan, t))}
            >↻ Restart round</button>
          )}
        </div>
        {current && (
          <div className="row" style={{ gap: 8 }}>
            <span>Round broken? Give</span>
            <input type="number" min={0} max={100} placeholder="0-100" value={doneScore} onChange={(e) => setDoneScore(e.target.value)} style={numInput} aria-label="Score for this stop" />
            <button
              disabled={readScore(doneScore) == null}
              onClick={() => {
                const s = readScore(doneScore);
                if (s != null && ask(`Mark ${current.slot.stop} done for ${name} with ${s} pts and move them to the next stop?`)) {
                  apply(buildMarkDone(room, plan, t, s, serverNow(fb.db)));
                  setDoneScore('');
                }
              }}
            >✅ Mark done → next stop</button>
          </div>
        )}
        <div className="row" style={{ gap: 8 }}>
          <button
            className="secondary"
            onClick={() => { const n = window.prompt('New team name', name); if (n) apply(buildRenameTeam(t, n)); }}
          >✏️ Rename team</button>
        </div>
      </div>

      <MemberTools fb={fb} code={code} room={room} plan={plan} teamId={t} />
      <ScoreTools fb={fb} code={code} room={room} plan={plan} teamId={t} />
    </div>
  );
}

/** Every member: online?, last tap, downloaded stop, and what the host can do with them. */
function MemberTools({ fb, code, room, plan, teamId: t }: {
  fb: Fb; code: string; room: Room; plan: PlannedRound[]; teamId: string;
}) {
  const apply = (u: Updates | null) => hostApply(fb, code, u);
  const members = membersOfTeam(room, t);
  const ids = teamIds(room);
  const leader = teamLeader(room, t);
  return (
    <div style={section}>
      <h3 style={h3}>👥 Members</h3>
      <div className="muted" style={{ fontSize: 15 }}>
        Phones always follow their team's step. Offline (📵) players are never waited for.
      </div>
      {members.length === 0 && <div className="muted">Nobody on this team.</div>}
      {members.map((m) => {
        const st = playerStatus(room, plan, m.id);
        const isHolder = room.holders[t] === m.id;
        return (
          <div key={m.id} style={{ display: 'grid', gap: 6, paddingBottom: 8, borderBottom: '1px dashed #c9b9a6' }}>
            <div style={{ fontSize: 18 }}>
              <strong>{crown(room, t, m.id)}{m.name}</strong>{isHolder && ' 📱 holder'}
              {' · '}{st.online ? '🟢 online' : '📵 offline'}
            </div>
            <div className="muted" style={{ fontSize: 15 }}>
              Last tap: {st.lastTap ? <>{st.lastTap} {st.tapCounts ? '✅ (counts now)' : '(old)'}</> : 'none yet'}
              {' · '}Loaded: {st.downloaded ?? '—'}
            </div>
            <div className="row" style={{ gap: 6 }}>
              <button className="secondary small" onClick={() => { const n = window.prompt(`New name for ${m.name}`, m.name); if (n) apply(buildRenamePlayer(m.id, n)); }}>✏️ Rename</button>
              {leader !== m.id && <button className="secondary small" onClick={() => apply(buildSetLeader(t, m.id))}>👑 Make leader</button>}
              {!isHolder && <button className="secondary small" onClick={() => ask(`Give the team's phone to ${m.name}? Any progress of the current holder is cleared.`) && apply(buildSetHolder(room, t, m.id))}>📱 Make holder</button>}
              {st.online && <button className="secondary small" onClick={() => ask(`Mark ${m.name} offline? Their taps will not be waited for. If their phone is really on, it comes back online by itself.`) && apply(buildMarkOffline(room, m.id))}>📵 Mark offline</button>}
              <select
                value={t}
                aria-label={`Move ${m.name}`}
                onChange={(e) => ask(`Move ${m.name} to ${room.teams[e.target.value].name}?`) && apply(buildMovePlayer(room, m.id, e.target.value, teamsConfig.rotation.passCountsAsTurn))}
                style={{ fontSize: 16 }}
              >
                {ids.map((o) => <option key={o} value={o}>{o === t ? 'Move to…' : `${room.teams[o].symbol} ${room.teams[o].name}`}</option>)}
              </select>
              <button className="danger small" onClick={() => ask(`Remove ${m.name} from the room? Their phone shows "You were removed by the host"; they can join again with the code.`) && apply(buildKickPlayer(room, m.id, teamsConfig.rotation.passCountsAsTurn))}>🚫 Remove</button>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** A table of the team's score per stop, editable, plus the bonus/penalty points. */
function ScoreTools({ fb, code, room, plan, teamId: t }: {
  fb: Fb; code: string; room: Room; plan: PlannedRound[]; teamId: string;
}) {
  const apply = (u: Updates | null) => hostApply(fb, code, u);
  const [edit, setEdit] = useState<Record<string, string>>({});
  const [adjust, setAdjust] = useState(String(room.adjust[t] ?? 0));
  const ts = room.teamState[t];
  const name = room.teams[t].name;
  return (
    <div style={section}>
      <h3 style={h3}>🎯 Scores</h3>
      <table style={{ borderCollapse: 'collapse', fontSize: 16, width: '100%' }}>
        <thead>
          <tr style={{ textAlign: 'left' }}><th>Stop</th><th>Score</th><th>Best</th><th>Set to</th></tr>
        </thead>
        <tbody>
          {plan.map((r, i) => {
            const id = r.slot.id;
            const score = countedSubs(room)[id]?.[t]?.score;
            const best = room.stats[id]?.[t]?.best?.score;
            // The round being played right now writes its own score: edit it after.
            const live = ts?.roundIndex === i && (ts.phase === 'intro' || ts.phase === 'playing');
            const value = edit[id] ?? '';
            return (
              <tr key={id} style={{ borderTop: '1px solid #e5d8c8' }}>
                <td style={{ padding: '4px 4px 4px 0' }}>{i + 1}. {r.slot.stop}</td>
                <td><strong>{score ?? '—'}</strong></td>
                <td className="muted">{best ?? '—'}</td>
                <td>
                  {live ? <span className="muted">playing now</span> : (
                    <span className="row" style={{ gap: 4, flexWrap: 'nowrap' }}>
                      <input type="number" min={0} max={100} value={value} placeholder="0-100" aria-label={`New score for ${r.slot.stop}`}
                        onChange={(e) => setEdit({ ...edit, [id]: e.target.value })} style={{ ...numInput, width: 88, minHeight: 44, fontSize: 16 }} />
                      <button className="small" disabled={readScore(value) == null} style={{ minHeight: 44 }}
                        onClick={() => { const s = readScore(value); if (s != null && ask(`Set ${name}'s score for ${r.slot.stop} to ${s}?`)) { apply(buildSetRoundScore(room, t, id, s, serverNow(fb.db))); setEdit({ ...edit, [id]: '' }); } }}
                      >Save</button>
                      {score != null && (
                        <button className="secondary small" style={{ minHeight: 44 }} title="Clear this score"
                          onClick={() => ask(`Clear ${name}'s score for ${r.slot.stop}?`) && apply(buildSetRoundScore(room, t, id, null, 0))}
                        >✕</button>
                      )}
                    </span>
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="row" style={{ gap: 8 }}>
        Bonus / penalty points (now {room.adjust[t] ?? 0}):
        <input type="number" value={adjust} onChange={(e) => setAdjust(e.target.value)} style={numInput} aria-label="Bonus or penalty points" />
        <button className="small" onClick={() => apply(buildSetAdjust(t, Number(adjust)))}>Save</button>
        {[-5, 5].map((d) => (
          <button key={d} className="secondary small" onClick={() => { const n = (room.adjust[t] ?? 0) + d; setAdjust(String(n)); apply(buildSetAdjust(t, n)); }}>{d > 0 ? '+' : ''}{d}</button>
        ))}
      </div>
    </div>
  );
}

// ---------- whole room ----------

const SPEEDS = [
  { f: 0.5, label: 'Half as long (×0.5)' },
  { f: 0.75, label: 'Shorter (×0.75)' },
  { f: 1, label: 'Normal (×1)' },
  { f: 1.25, label: 'Longer (×1.25)' },
  { f: 1.5, label: 'Much longer (×1.5)' },
];

/** Timer speed, add/delete/rename teams, players with no team, reset to lobby / reopen. */
export function RoomTools({ fb, code, room }: { fb: Fb; code: string; room: Room }) {
  const [open, setOpen] = useState(false);
  const apply = (u: Updates | null) => hostApply(fb, code, u);
  if (!open) return <div><button className="secondary" onClick={() => setOpen(true)}>🛠 Room tools: timers, teams, reset…</button></div>;

  const ids = teamIds(room);
  const f = room.meta.timerFactor ?? 1;
  const speeds = SPEEDS.some((s) => s.f === f) ? SPEEDS : [...SPEEDS, { f, label: `Current (×${f})` }];
  const noTeam = playersList(room).filter((p) => !teamOf(room, p.id));
  const phase = room.state.phase;

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <div><button className="secondary" onClick={() => setOpen(false)}>Hide room tools</button></div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 12, alignItems: 'start' }}>
        <div style={section}>
          <h3 style={h3}>⏱ Timers</h3>
          <label className="row" style={{ gap: 8 }}>
            Round length:
            <select value={f} onChange={(e) => apply(buildSetTimerFactor(Number(e.target.value)))} style={{ fontSize: 17 }}>
              {speeds.map((s) => <option key={s.f} value={s.f}>{s.label}</option>)}
            </select>
          </label>
          <div className="muted" style={{ fontSize: 15 }}>For rounds that start from now on. Running timers: use a team's ⏸ / ➕ 30 s.</div>
        </div>

        <div style={section}>
          <h3 style={h3}>🚩 Teams</h3>
          {ids.map((t) => {
            const n = membersOfTeam(room, t).length;
            return (
              <div key={t} className="row" style={{ gap: 6 }}>
                <span style={{ flex: 1 }}><TeamBadge team={room.teams[t]} /> <span className="muted">👥 {n}</span></span>
                <button className="secondary small" onClick={() => { const v = window.prompt('New team name', room.teams[t].name); if (v) apply(buildRenameTeam(t, v)); }}>✏️ Rename</button>
                {n === 0 && <button className="danger small" onClick={() => ask(`Delete the empty team ${room.teams[t].name}?`) && apply(buildDeleteTeam(room, t))}>🗑 Delete</button>}
              </div>
            );
          })}
          <div><button className="secondary" onClick={() => apply(buildAddTeam(room, teamsConfig.teams))}>➕ Add an empty team</button></div>
          <div className="muted" style={{ fontSize: 15 }}>Move players onto a new team with a team's 🛠 Host tools (or click names in the lobby). A team that gets its first player mid-game starts at stop 1.</div>
        </div>

        {noTeam.length > 0 && (
          <div style={section}>
            <h3 style={h3}>🙋 Players with no team</h3>
            {noTeam.map((p) => (
              <div key={p.id} className="row" style={{ gap: 6 }}>
                <span style={{ flex: 1 }}>{p.name}{p.connected ? '' : ' 📵'}</span>
                <button className="danger small" onClick={() => ask(`Remove ${p.name} from the room?`) && apply(buildKickPlayer(room, p.id, teamsConfig.rotation.passCountsAsTurn))}>🚫 Remove</button>
              </div>
            ))}
            <div className="muted" style={{ fontSize: 15 }}>New players are put on the smallest team automatically.</div>
          </div>
        )}

        {phase !== 'lobby' && (
          <div style={section}>
            <h3 style={h3}>♻️ Room</h3>
            {phase === 'end' && (
              <button onClick={() => ask('Reopen the game? Every team goes back to where it was, scores kept.') && apply(buildReopenGame())}>↩ Reopen game</button>
            )}
            <button
              className="danger"
              onClick={() => {
                if (!ask('Reset the room to the lobby? Players and teams stay, but EVERY score and every team\'s progress is erased.')) return;
                holdEngine();
                resetRoomToLobby(fb.db, code).catch((e) => alert(`That did not work: ${e}`));
              }}
            >↺ Reset room to lobby</button>
          </div>
        )}
      </div>
    </div>
  );
}
