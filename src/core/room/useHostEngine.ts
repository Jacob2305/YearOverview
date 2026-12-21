// Runs on the host's screen only. Moves phases along when timers end,
// handles "pass" requests and puts late joiners on teams.
import { useEffect, useRef } from 'react';
import type { Database } from 'firebase/database';
import { gameConfig } from '../../config/game.config';
import { teamsConfig } from '../../config/teams.config';
import type { PlannedRound } from '../plan';
import { serverNow } from '../timer';
import { applyUpdates } from './api';
import { allTeamsDone, buildAssignLateJoiners, buildNextPhase, buildPass, timeLeftMs } from './logic';
import type { Room } from './types';

export function useHostEngine(db: Database, code: string | null, room: Room | null | undefined, plan: PlannedRound[]) {
  const roomRef = useRef(room);
  roomRef.current = room;
  const busy = useRef(false);
  const allDoneSince = useRef<number | null>(null);

  useEffect(() => {
    if (!code) return;
    const finalMs = gameConfig.final.solveMs * (roomRef.current?.meta.timerFactor ?? 1);

    const tick = async () => {
      const r = roomRef.current;
      if (!r || busy.current) return;
      busy.current = true;
      try {
        // 1. "Pass to next person" requests
        for (const teamId of Object.keys(r.passReq)) {
          await applyUpdates(db, code, buildPass(r, teamId, teamsConfig.rotation.passCountsAsTurn));
        }
        // 2. Late joiners go to the smallest team
        await applyUpdates(db, code, buildAssignLateJoiners(r));

        // 3. Timers
        const s = r.state;
        if (s.pausedLeftMs != null || s.endsAt == null) return;
        const now = serverNow(db);
        const left = timeLeftMs(s, now);

        // Everyone finished early: short pause, then results.
        if (s.phase === 'playing' && allTeamsDone(r)) {
          allDoneSince.current ??= now;
          if (now - allDoneSince.current > 1500) {
            allDoneSince.current = null;
            await applyUpdates(db, code, buildNextPhase(r, plan, now, finalMs));
          }
          return;
        }
        allDoneSince.current = null;

        const everyoneSolvedFinal =
          s.phase === 'final' && Object.keys(r.teams).length > 0 &&
          Object.keys(r.teams).every((t) => r.final[t] || !Object.values(r.assign).includes(t));
        const grace = s.phase === 'playing' ? gameConfig.submitGraceMs : 0;
        const timeUp = left <= 0 && now >= s.endsAt + grace;
        if ((timeUp && s.autoAdvance) || everyoneSolvedFinal) {
          await applyUpdates(db, code, buildNextPhase(r, plan, now, finalMs));
        }
      } catch (e) {
        console.error('host engine', e);
      } finally {
        busy.current = false;
      }
    };

    const t = setInterval(tick, 300);
    return () => clearInterval(t);
  }, [db, code, plan]);
}
