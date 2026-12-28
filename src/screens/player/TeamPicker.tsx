// Lobby on a phone: every team is listed with its players, and you pick your own:
// "Join" moves you onto a team, "Make a new team" starts one (you lead it).
// The phone only asks (requestTeam); the host's screen applies it, and the host
// can still move anyone around afterwards.
import { useEffect, useState } from 'react';
import { teamsConfig } from '../../config/teams.config';
import { trackConfig } from '../../config/track.config';
import { membersOfTeam, requestTeam, teamIds, teamLeader, teamOf, type Fb, type Room } from '../../core/room';
import { TeamBadge } from '../shared';

export function TeamPicker({ fb, code, uid, room }: { fb: Fb; code: string; uid: string; room: Room }) {
  const t = trackConfig.text;
  const mine = teamOf(room, uid);
  const ids = teamIds(room);
  // What I last asked for, until the host's screen has applied it.
  const [asked, setAsked] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const pending = asked != null && !!room.teamReq[uid];
  useEffect(() => { if (!room.teamReq[uid]) setAsked(null); }, [room.teamReq[uid]]); // eslint-disable-line react-hooks/exhaustive-deps

  const ask = (want: string) => {
    setAsked(want);
    setFailed(false);
    requestTeam(fb.db, code, uid, want).catch((e) => { console.warn('Team pick not saved', e); setAsked(null); setFailed(true); });
  };

  const aloneOnMine = mine != null && membersOfTeam(room, mine).length === 1;
  const canCreate = !aloneOnMine && ids.length < teamsConfig.teams.length;

  return (
    <div className="phone-col" style={{ padding: 12, display: 'grid', gap: 12 }}>
      <div className="card" style={{ display: 'grid', gap: 6 }}>
        <div style={{ fontSize: 24, fontWeight: 900 }}>{t.pickTitle}</div>
        {mine
          ? <div className="row" style={{ gap: 8 }}><span className="eyebrow">{t.pickYoureOn}</span><TeamBadge team={room.teams[mine]} /></div>
          : <div style={{ fontSize: 18 }}>{ids.length ? t.pickNone : t.pickNoTeams}</div>}
        <div className="muted" style={{ fontSize: 16 }}>{t.pickHostNote}</div>
      </div>

      {ids.map((id) => {
        const team = room.teams[id];
        const leader = teamLeader(room, id);
        const members = membersOfTeam(room, id).sort((a, b) => Number(b.id === leader) - Number(a.id === leader));
        const here = id === mine;
        return (
          <div key={id} className="card" style={{ display: 'grid', gap: 8, borderColor: team.color, borderWidth: 5 }}>
            <div className="row" style={{ justifyContent: 'space-between', flexWrap: 'nowrap', gap: 8 }}>
              <TeamBadge team={team} big />
              <strong style={{ fontSize: 18, whiteSpace: 'nowrap' }}>👥 {members.length}</strong>
            </div>
            <div className="row" style={{ gap: 6 }}>
              {members.length
                ? members.map((m) => (
                    <span key={m.id} className="pill" style={{ fontSize: 16, opacity: m.connected ? 1 : 0.5, fontWeight: m.id === uid ? 900 : 700 }}>
                      {m.id === leader && '👑 '}{m.name}{m.id === uid && ` (${t.pickYou})`}
                    </span>
                  ))
                : <span className="muted">{t.pickEmpty}</span>}
            </div>
            {here
              ? <div className="card" style={{ padding: 10, background: '#dcfbe9', fontWeight: 900, textAlign: 'center', boxShadow: 'none' }}>✓ {t.pickHere}</div>
              : <button className="big" disabled={pending} onClick={() => ask(id)}>
                  {pending && asked === id ? '⏳ …' : `${t.pickJoin} ${team.name}`}
                </button>}
          </div>
        );
      })}

      <button className="secondary big" disabled={pending || !canCreate} onClick={() => ask('new')}>
        {pending && asked === 'new' ? '⏳ …' : t.pickCreate}
      </button>
      {aloneOnMine && <div className="muted" style={{ fontSize: 16, textAlign: 'center' }}>{t.pickAlone}</div>}
      {failed && <div style={{ fontSize: 16, textAlign: 'center', fontWeight: 800 }}>{t.pickFailed}</div>}
    </div>
  );
}
