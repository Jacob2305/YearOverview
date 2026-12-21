// Lobby: room code + QR, players joining, making teams.
import { useState } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { teamsConfig } from '../../config/teams.config';
import {
  applyUpdates, buildMovePlayer, buildNextPhase, buildShuffleTeams, membersOfTeam, playersList,
  teamIds, teamOf, type Fb, type Room,
} from '../../core/room';
import { serverNow } from '../../core/timer';
import type { PlannedRound } from '../../core/plan';
import { TeamBadge } from '../shared';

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
    if (confirm(`Remove ${name} from the room?`)) apply({ [`players/${uid}`]: null, [`assign/${uid}`]: null });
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
        {isSel && '👉 '}{p.name}{p.connected === false && ' 📵'}
      </button>
    );
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'minmax(300px, 380px) 1fr', gap: 24, alignItems: 'start' }}>
      <div className="card" style={{ textAlign: 'center' }}>
        <div style={{ fontSize: 22 }}>Join on your phone</div>
        <div style={{ fontSize: 20 }} className="muted">{window.location.host}/play</div>
        <div style={{ fontSize: 96, fontWeight: 900, letterSpacing: 10, lineHeight: 1.1 }}>{code}</div>
        <div style={{ background: '#fff', padding: 12, display: 'inline-block', borderRadius: 12 }}>
          <QRCodeSVG value={joinUrl} size={240} />
        </div>
        <p className="muted">First names only 🙂</p>
      </div>

      <div style={{ display: 'grid', gap: 16 }}>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0 }}>👥 {players.length} players</h2>
          <div className="row">
            <button className="secondary" onClick={shuffle} disabled={players.length === 0}>🔀 {hasTeams ? 'Reshuffle' : 'Make teams'}</button>
            <button
              onClick={() => apply(buildNextPhase(room, plan, serverNow(fb.db), 0))}
              disabled={!hasTeams || players.length === 0}
              style={{ fontSize: 24 }}
            >
              ▶ Start the trip!
            </button>
          </div>
        </div>

        {!hasTeams && (
          <div className="card row" style={{ minHeight: 80 }}>
            {players.length ? players.map((p) => <span key={p.id} className="card" style={{ padding: '6px 12px' }}>{p.name}</span>) : <span className="muted">Waiting for players…</span>}
          </div>
        )}

        {hasTeams && (
          <>
            <p className="muted" style={{ margin: 0 }}>
              {selected ? `Now click a team to move ${room.players[selected]?.name}.` : 'Click a name, then a team, to move someone. Late joiners go to the smallest team.'}
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 12 }}>
              {ids.map((t) => {
                const members = membersOfTeam(room, t);
                return (
                  <div
                    key={t}
                    className="card"
                    onClick={() => moveTo(t)}
                    style={{ borderColor: room.teams[t].color, borderWidth: 6, cursor: selected ? 'pointer' : undefined, outline: selected ? '3px dashed var(--ink)' : undefined }}
                  >
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <TeamBadge team={room.teams[t]} />
                      <strong>{members.length}</strong>
                    </div>
                    <div className="row" style={{ marginTop: 10 }} onClick={(e) => e.stopPropagation()}>
                      {members.map((m) => chip(m.id))}
                      {members.length === 0 && <span className="muted">Empty (sits out)</span>}
                    </div>
                  </div>
                );
              })}
            </div>
            {players.some((p) => !teamOf(room, p.id)) && <p className="muted">Assigning new players…</p>}
          </>
        )}

        {selected && (
          <div className="row">
            <button className="danger" onClick={() => { kick(selected); setSelected(null); }}>Remove {room.players[selected]?.name} from room</button>
            <button className="secondary" onClick={() => setSelected(null)}>Cancel</button>
          </div>
        )}
      </div>
    </div>
  );
}
