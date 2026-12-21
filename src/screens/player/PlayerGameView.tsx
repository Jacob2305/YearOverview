// What a joined player sees, by phase.
import { gameConfig } from '../../config/game.config';
import { teamOf, timeLeftMs, type Fb, type Room } from '../../core/room';
import { funTitles } from '../../core/scoring';
import type { PlannedRound } from '../../core/plan';
import { useServerNow } from '../../core/timer';
import { Center, Countdown, LetterTile, TeamBadge, useTotals } from '../shared';
import { PlayerRound, PassButton } from './PlayerRound';
import { FinalPuzzle } from './FinalPuzzle';

export function PlayerGameView({ fb, code, uid, room, plan, onLeave }: {
  fb: Fb; code: string; uid: string; room: Room; plan: PlannedRound[]; onLeave: () => void;
}) {
  const now = useServerNow(fb.db);
  const s = room.state;
  const teamId = teamOf(room, uid);
  const team = teamId ? room.teams[teamId] : undefined;
  const me = room.players[uid];
  const r = plan[s.roundIndex];
  const holderId = teamId ? room.holders[teamId] : undefined;
  const holderName = holderId ? room.players[holderId]?.name : undefined;
  const isHolder = holderId === uid;
  const left = timeLeftMs(s, now);
  const paused = s.pausedLeftMs != null;
  const { totals, ranked } = useTotals(room, plan);

  // The holder's minigame takes over the whole screen.
  if (s.phase === 'playing' && r && teamId && isHolder) {
    return <PlayerRound fb={fb} code={code} uid={uid} room={room} round={r} teamId={teamId} timeLeftMs={left} />;
  }

  const header = (
    <div className="row" style={{ justifyContent: 'space-between', padding: '8px 12px', borderBottom: '3px solid var(--ink)', background: 'var(--card)' }}>
      <strong>{me?.name}</strong>
      <TeamBadge team={team} />
    </div>
  );

  let body: React.ReactNode;
  if (!teamId && s.phase !== 'end') {
    body = <Center><div style={{ fontSize: 64 }}>🚐</div><h2>You're in, {me?.name}!</h2><p>The host is putting you on a team…</p></Center>;
  } else if (s.phase === 'lobby') {
    body = <Center><div style={{ fontSize: 64 }}>{team?.symbol}</div><h2>You're on</h2><TeamBadge team={team} big /><p>Find your teammates! The trip starts soon.</p></Center>;
  } else if ((s.phase === 'intro' || s.phase === 'playing') && r) {
    const Teammate = r.def.TeammateView;
    body = (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
        <div style={{ textAlign: 'center', padding: 12 }}>
          <div className="muted">Stop {s.roundIndex + 1} · {r.slot.letter ? '🔤 Letter round' : '⭐ Bonus round'}</div>
          <h2 style={{ margin: '4px 0' }}>{r.def.title}</h2>
          <Countdown ms={left} paused={paused} size={32} />
        </div>
        {s.phase === 'intro' && (
          <Center>
            <p style={{ fontSize: 20 }}>{r.def.instructions}</p>
            {isHolder
              ? <div className="card pop" style={{ fontSize: 24, fontWeight: 900 }}>📱 You're holding the phone this round!<div style={{ fontSize: 18, fontWeight: 600 }}>Get your team huddled around you.</div></div>
              : <div className="card pop" style={{ fontSize: 24, fontWeight: 900 }}>🫂 Huddle around {holderName ?? 'your teammate'}!</div>}
          </Center>
        )}
        {s.phase === 'playing' && (
          Teammate
            ? <div className="round-stage" style={{ flex: 1 }}><Teammate content={r.def.content} seed={`${room.meta.seed}:${s.roundId}:${s.attempt}`} /></div>
            : <Center><div style={{ fontSize: 72 }}>🫂</div><h2>Huddle around {holderName ?? 'your teammate'}!</h2><p>Help them out!</p></Center>
        )}
        <div style={{ padding: 12 }}><PassButton fb={fb} code={code} uid={uid} room={room} teamId={teamId!} /></div>
      </div>
    );
  } else if (s.phase === 'results' && r) {
    const sub = room.subs[r.slot.id]?.[teamId!];
    const rank = ranked.find((x) => x.teamId === teamId)?.rank;
    body = (
      <Center>
        <h2>{r.def.title}</h2>
        {s.skipped ? <p>Round skipped.</p> : <div style={{ fontSize: 48, fontWeight: 900 }} className="pop">+{sub?.score ?? 0} pts</div>}
        {sub?.detail && !s.skipped && <div className="muted">{sub.detail}</div>}
        {r.slot.letter && <div className="row pop" style={{ justifyContent: 'center', fontSize: 22, fontWeight: 800 }}>Your team got <LetterTile letter={r.slot.letter} /></div>}
        <div>Team total: <strong>{totals[teamId!]}</strong> · Rank #{rank}</div>
        <p className="muted">Look at the big screen!</p>
      </Center>
    );
  } else if (s.phase === 'final') {
    body = <FinalPuzzle fb={fb} code={code} uid={uid} room={room} plan={plan} teamId={teamId!} timeLeftMs={left} />;
  } else if (s.phase === 'end') {
    const title = funTitles(ranked, gameConfig.final.titles)[teamId ?? ''];
    const rank = ranked.find((x) => x.teamId === teamId)?.rank;
    body = (
      <Center>
        <div className="row" style={{ justifyContent: 'center', gap: 4 }}>
          {gameConfig.final.word.split('').map((l, i) => <LetterTile key={i} letter={l} size={38} />)}
        </div>
        <div style={{ fontSize: 26, fontWeight: 900 }}>“{gameConfig.final.verse}”</div>
        <div className="muted">{gameConfig.final.reference}</div>
        {teamId && <>
          <TeamBadge team={team} big />
          <div style={{ fontSize: 22, fontWeight: 800 }}>#{rank} · {totals[teamId]} pts</div>
          <div className="card pop" style={{ fontSize: 22, fontWeight: 900 }}>{title}</div>
        </>}
        <button className="secondary" onClick={onLeave}>Leave game</button>
      </Center>
    );
  }

  return (
    <div style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column' }}>
      {header}
      <div style={{ flex: 1, overflow: 'auto' }}>{body}</div>
    </div>
  );
}
