// The end on the big screen: the final scoreboard with a fun title for every
// team, then the Year Overview slideshow (one slide per round).
import { useState } from 'react';
import { buildReopenGame, type Fb, type Room } from '../../core/room';
import type { PlannedRound } from '../../core/plan';
import { FinalScores } from '../shared';
import { OverviewSlideshow } from '../Overview';
import { hostApply, RoomTools } from './HostTools';

export function HostFinal({ fb, code, room, plan }: { fb: Fb; code: string; room: Room; plan: PlannedRound[] }) {
  const [showOverview, setShowOverview] = useState(false);

  if (showOverview) return <OverviewSlideshow room={room} plan={plan} onExit={() => setShowOverview(false)} />;

  return (
    <div style={{ display: 'grid', gap: 18, textAlign: 'center', maxWidth: 1200, margin: '0 auto' }}>
      <div className="pop" style={{ fontSize: 52, fontWeight: 900, lineHeight: 1.1 }}>🏆 Final scores</div>
      <FinalScores room={room} plan={plan} big />
      <div>
        <button onClick={() => setShowOverview(true)} style={{ fontSize: 30, padding: '14px 40px' }}>📖 Year Overview ▶</button>
      </div>
      {/* Ended by mistake? Back to the game with everything kept. */}
      <div className="row" style={{ justifyContent: 'center', gap: 10, marginTop: 20 }}>
        <button
          className="secondary"
          onClick={() => confirm('Reopen the game? Every team goes back to where it was, scores kept.') && hostApply(fb, code, buildReopenGame())}
        >↩ Reopen game</button>
      </div>
      <div style={{ textAlign: 'left' }}><RoomTools fb={fb} code={code} room={room} /></div>
    </div>
  );
}
