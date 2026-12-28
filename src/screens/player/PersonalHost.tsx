// Personal rooms: a player made their own room on /play, so there is no host screen.
// This runs on the room maker's phone only (it is the room's host):
// - puts them on a team as its 👑 leader and starts the trail at once,
// - runs the host engine (ready taps, timers, next stop, late joiners go on the team),
// (Going back to the roadmap mid-stop is the leader's ☰ menu, RoundMenu.tsx, in every room.)
import { useEffect, useRef } from 'react';
import { teamsConfig } from '../../config/teams.config';
import type { PlannedRound } from '../../core/plan';
import { applyUpdates, buildStartPersonalRoom, type Fb, type Room } from '../../core/room';
import { useHostEngine } from '../../core/room/useHostEngine';

export function PersonalHost({ fb, code, uid, room, plan }: { fb: Fb; code: string; uid: string; room: Room; plan: PlannedRound[] }) {
  useHostEngine(fb.db, code, room, plan);

  // Just made the room: one team (me as leader), then straight onto the trail.
  const started = useRef(false);
  useEffect(() => {
    if (started.current || room.state.phase !== 'lobby' || !room.players[uid]) return;
    started.current = true;
    applyUpdates(fb.db, code, buildStartPersonalRoom(room, plan, uid, teamsConfig.teams[0])).catch((e) => {
      console.warn('Could not start the personal room', e);
      started.current = false;
    });
  }, [room, plan, uid, code, fb.db]);

  return null;
}
