// Lobby: room code + QR, players joining, making teams.
// Players can join or make a team on their own phones (TeamPicker); the host can
// still shuffle everyone or click-to-move anyone.
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { teamsConfig } from '../../config/teams.config';
import {
  applyUpdates, buildKickPlayer, buildMovePlayer, buildSetLeader, buildShuffleTeams, buildStartGame, membersOfTeam, playersList,
  teamIds, teamLeader, teamOf, type Fb, type Room,
} from '../../core/room';
import type { PlannedRound } from '../../core/plan';
import { crown, TeamBadge } from '../shared';
import { NextRoundReady } from './HostGame';
import { RoomTools } from './HostTools';

export function HostLobby({ fb, code, room, plan }: { fb: Fb; code: string; room: Room; plan: PlannedRound[] }) {
  const [selected, setSelected] = useState<string | null>(null); // player picked to move
  const joinUrl = `${window.location.origin}/play?code=${code}`;
  const players = playersList(room).sort((a, b) => a.joinedAt - b.joinedAt);
  const ids = teamIds(room);
  const hasTeams = ids.length > 0;
  const apply = (u: Parameters<typeof applyUpdates>[2]) => applyUpdates(fb.db, code, u);

  function shuffle() {
    if (hasTeams && !confirm('Reshuffle everyone into new teams?')) return;
    apply(buildShuffleTeams(room, {
      targetSize: teamsConfig.targetTeamSize, minSize: teamsConfig.minTeamSize, styles: teamsConfig.teams,
    }));
  }

  function moveTo(teamId: string) {
    if (!selected) return;
    apply(buildMovePlayer(room, selected, teamId, teamsConfig.rotation.passCountsAsTurn));
    setSelected(null);
  }

  function kick(uid: string) {
    const name = room.players[uid]?.name;
    if (confirm(`Remove ${name} from the room?`)) apply(buildKickPlayer(room, uid, teamsConfig.rotation.passCountsAsTurn));
  }

  const chip = (uid: string) => {
    const p = room.players[uid];
    const isSel = selected === uid;
    return (
      <button
        key={uid}
        className={isSel ? '' : 'secondary'}
        onClick={() => setSelected(isSel ? null : uid)}
        style={{ opacity: p.connected === false ? 0.5 : 1, fontSize: 18 }}
        title="Click to select, then click a team to move them"
      >
        {isSel && '👉 '}{crown(room, teamOf(room, uid), uid)}{p.name}{p.connected === false && ' 📵'}
      </button>
    );
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 420px) minmax(0, 1fr)', gap: 24, alignItems: 'start' }}>
      <div className="card" style={{ textAlign: 'center', display: 'grid', gap: 8, justifyItems: 'center', padding: 20 }}>
        <div style={{ fontSize: 26, fontWeight: 900 }}>📱 Join on your phone</div>
        <div style={{ fontSize: 22, fontWeight: 700 }} className="muted">{window.location.host}/play</div>
        <div style={{ fontSize: 'clamp(72px, 8vw, 120px)', fontWeight: 900, letterSpacing: '0.12em', lineHeight: 1, color: 'var(--grape)', textShadow: '4px 4px 0 var(--lemon)', paddingLeft: '0.12em' }}>{code}</div>
        <div style={{ background: '#fff', padding: 12, borderRadius: 16, border: '3px solid var(--ink)', width: '100%', maxWidth: 340, maxHeight: '44dvh', aspectRatio: '1' }}>
          <QRCodeSVG value={joinUrl} size={320} style={{ width: '100%', height: '100%', display: 'block' }} />
        </div>
        <p className="muted" style={{ margin: 0 }}>First names only 🙂</p>
      </div>

      <div style={{ display: 'grid', gap: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 32 }}>👥 {players.length} players</h2>
          <div className="row">
            <button className="secondary" onClick={shuffle} disabled={players.length === 0}>🔀 {hasTeams ? 'Reshuffle' : 'Make teams'}</button>
            <button
              onClick={() => apply(buildStartGame(room, plan))}
              disabled={!hasTeams || players.length === 0}
              style={{ fontSize: 24 }}
            >
              ▶ Start the trip!
            </button>
          </div>
        </div>

        <p className="muted" style={{ margin: 0, fontSize: 17 }}>📱 Players can join a team or make a new one on their phones. You can still move anyone, or press {hasTeams ? 'Reshuffle' : 'Make teams'}.</p>
        {!hasTeams && (
          <div className="card row" style={{ minHeight: 80 }}>
            {players.length ? players.map((p) => <span key={p.id} className="card" style={{ padding: '6px 12px' }}>{p.name}</span>) : <span className="muted">Waiting for players…</span>}
          </div>
        )}

        {hasTeams && (
          <>
            <p className="muted" style={{ margin: 0, fontSize: 17 }}>
              {selected
                ? `Now click a team to move ${room.players[selected]?.name}, or make them leader.`
                : 'Click a name, then a team, to move someone. The top name is the team leader 👑 (starts each stop and takes the team back to the map): press ⬆ to move someone to the top. Whoever makes a team leads it.'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 14 }}>
              {ids.map((t) => {
                // The leader is always the top name.
                const leader = teamLeader(room, t);
                const members = membersOfTeam(room, t).sort((a, b) => Number(b.id === leader) - Number(a.id === leader));
                return (
                  <div
                    key={t}
                    className="card"
                    onClick={() => moveTo(t)}
                    style={{ borderColor: room.teams[t].color, borderWidth: 6, cursor: selected ? 'pointer' : undefined, outline: selected ? '3px dashed var(--ink)' : undefined }}
                  >
                    <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap' }}>
                      <TeamBadge team={room.teams[t]} big />
                      <strong style={{ fontSize: 22 }}>👥 {members.length}</strong>
                    </div>
                    <div style={{ marginTop: 10, display: 'grid', gap: 6, justifyItems: 'start' }} onClick={(e) => e.stopPropagation()}>
                      {members.map((m) => (
                        <div key={m.id} className="row" style={{ gap: 6, flexWrap: 'nowrap' }}>
                          {chip(m.id)}
                          {m.id !== leader && (
                            <button className="secondary small" title={`Move ${m.name} to the top: make them the leader`} aria-label={`Make ${m.name} the leader`} onClick={() => apply(buildSetLeader(t, m.id))}>⬆</button>
                          )}
                        </div>
                      ))}
                      {members.length === 0 && <span className="muted">Empty (sits out)</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            {players.some((p) => !teamOf(room, p.id)) && (
              <div className="card" style={{ display: 'grid', gap: 8 }}>
                <strong>🙋 No team yet (they're picking; anyone left goes to the smallest team when you start)</strong>
                <div className="row" style={{ gap: 6 }}>{players.filter((p) => !teamOf(room, p.id)).map((p) => chip(p.id))}</div>
              </div>
            )}
            <NextRoundReady room={room} next={plan[0]} label="the first round" />
          </>
        )}
        <RoomTools fb={fb} code={code} room={room} />

        {selected && (
          <div className="row">
            {teamOf(room, selected) && (
              <button onClick={() => { apply(buildSetLeader(teamOf(room, selected)!, selected)); setSelected(null); }}>👑 Make leader</button>
            )}
            <button className="danger" onClick={() => { kick(selected); setSelected(null); }}>Remove {room.players[selected]?.name} from room</button>
            <button className="secondary" onClick={() => setSelected(null)}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}
