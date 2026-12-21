// Final puzzle status, then the big reveal with every team's title.
import { gameConfig } from '../../config/game.config';
import {
  activeTeamIds, applyUpdates, buildAddTime, buildNextPhase, timeLeftMs, type Fb, type Room,
} from '../../core/room';
import { funTitles } from '../../core/scoring';
import type { PlannedRound } from '../../core/plan';
import { serverNow, useServerNow } from '../../core/timer';
import { Countdown, LetterTile, TeamBadge, useTotals } from '../shared';
import { RoadTripMap } from './RoadTripMap';

export function HostFinal({ fb, code, room, plan }: { fb: Fb; code: string; room: Room; plan: PlannedRound[] }) {
  const now = useServerNow(fb.db);
  const { ranked } = useTotals(room, plan);
  const titles = funTitles(ranked, gameConfig.final.titles);
  const word = gameConfig.final.word.toUpperCase();
  const solvedOrder = Object.entries(room.final).sort((a, b) => a[1].at - b[1].at).map(([t]) => t);

  if (room.state.phase === 'final') {
    return (
      <div style={{ display: 'grid', gap: 20 }}>
        <RoadTripMap plan={plan} current={plan.length} done={plan.length} final />
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h1 style={{ fontSize: 56, margin: 0 }}>🧩 Unscramble your letters!</h1>
          <Countdown ms={timeLeftMs(room.state, now)} paused={room.state.pausedLeftMs != null} size={80} />
        </div>
        <div className="row" style={{ gap: 10 }}>
          {plan.map((r) => r.slot.letter).filter(Boolean).map((l, i) => <LetterTile key={i} letter={l!} size={80} />)}
        </div>
        <p style={{ fontSize: 26 }}>Every team has the same {word.length} letters. Work together on your phones to find the word!</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 12 }}>
          {activeTeamIds(room).map((t) => {
            const place = solvedOrder.indexOf(t);
            return (
              <div key={t} className="card" style={{ fontSize: 24 }}>
                <TeamBadge team={room.teams[t]} />
                <div style={{ marginTop: 8, fontWeight: 900 }}>{place >= 0 ? `✅ Solved! (#${place + 1})` : '🤔 Thinking…'}</div>
              </div>
            );
          })}
        </div>
        <div className="row">
          <button className="secondary" onClick={() => applyUpdates(fb.db, code, buildAddTime(room, 30_000))}>➕ 30 s</button>
          <button style={{ fontSize: 24 }} onClick={() => applyUpdates(fb.db, code, buildNextPhase(room, plan, serverNow(fb.db), 0))}>🎉 Reveal the word</button>
        </div>
      </div>
    );
  }

  // End: the word, the verse, and a title for every team.
  return (
    <div style={{ display: 'grid', gap: 24, textAlign: 'center' }}>
      <div className="row pop" style={{ justifyContent: 'center', gap: 10 }}>
        {word.split('').map((l, i) => <LetterTile key={i} letter={l} size={96} />)}
      </div>
      <div className="pop">
        <div style={{ fontSize: 52, fontWeight: 900 }}>“{gameConfig.final.verse}”</div>
        <div style={{ fontSize: 30 }} className="muted">{gameConfig.final.reference}</div>
      </div>
      <div style={{ display: 'grid', gap: 12, maxWidth: 1000, margin: '0 auto', width: '100%' }}>
        {ranked.map((r) => (
          <div key={r.teamId} className="card row pop" style={{ justifyContent: 'space-between', fontSize: 26 }}>
            <span className="row" style={{ gap: 14 }}>
              <strong style={{ fontSize: 34 }}>#{r.rank}</strong>
              <TeamBadge team={room.teams[r.teamId]} big />
              <span style={{ fontWeight: 800 }}>{titles[r.teamId]}</span>
            </span>
            <strong style={{ fontSize: 34 }}>{r.total}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
