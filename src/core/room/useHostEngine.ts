// Runs on the host's screen only. Moves every team along on its own
// (leader tapped the stop on the trail -> intro, all tapped "I'm ready" ->
// play, time up / score in -> results, all tapped "Continue" -> trail at the
// next stop, or done), applies players' own team picks in the lobby, handles "pass" requests, puts late joiners on teams,
// keeps a scoring phone online in everyone-plays rounds, and ends the game
// (scores + Year Overview) once every team is done.
import { useEffect, useRef } from 'react';
import type { Database } from 'firebase/database';
import { gameConfig } from '../../config/game.config';
import { teamsConfig } from '../../config/teams.config';
import type { PlannedRound } from '../plan';
import { serverNow } from '../timer';
import { applyUpdates } from './api';
import {
  activeTeamIds, allTeamsDone, buildAssignLateJoiners, buildTeamRequests, buildEndGame, buildPass, buildReplayAfterEnd, buildReporterFailover,
  buildTeamAuto, teamRoundDone,
} from './logic';
import type { Room } from './types';

/** After a team's score is in, wait this long before showing its results. */
const SCORE_IN_WAIT_MS = 1500;

// The host's own buttons (Host tools) call holdEngine() so the engine waits a
// moment: it never acts on a room snapshot from before the host's change.
let holdUntil = 0;
export function holdEngine(ms = 1000) {
  holdUntil = Date.now() + ms;
}

export function useHostEngine(db: Database, code: string | null, room: Room | null | undefined, plan: PlannedRound[]) {
  const roomRef = useRef(room);
  roomRef.current = room;
  const busy = useRef(false);
  // teamId -> "round:attempt" and when its score first showed up
  const scoreInSince = useRef(new Map<string, { key: string; at: number }>());
  // The game only ends by itself when the last team FINISHES while we watch,
  // so "Reopen game" with every team done does not end it again at once.
  const sawUnfinished = useRef(false);

  useEffect(() => {
    if (!code) return;

    const tick = async () => {
      const r = roomRef.current;
      if (!r || busy.current) return;
      busy.current = true;
      try {
        // 1. "Pass to next person" requests
        for (const teamId of Object.keys(r.passReq)) {
          await applyUpdates(db, code, buildPass(r, teamId, teamsConfig.rotation.passCountsAsTurn));
        }
        // 2. Lobby: players picking their own team; in the game, late joiners go to the smallest team
        await applyUpdates(db, code, buildTeamRequests(r, teamsConfig.teams));
        await applyUpdates(db, code, buildAssignLateJoiners(r));
        // 3. Everyone-plays rounds: the scoring phone went offline -> pick another
        await applyUpdates(db, code, buildReporterFailover(r, plan));
        // After the end: a leader tapped "Play again" on a stop (from the trail on their phone).
        if (r.state.phase === 'end' && Date.now() >= holdUntil) {
          await applyUpdates(db, code, buildReplayAfterEnd(r, plan));
        }
        if (r.state.phase !== 'game') { sawUnfinished.current = false; return; }
        if (Date.now() < holdUntil) return;

        // 4. Every team on its own (the newest room data: steps 1-3 may have changed it)
        const room = roomRef.current;
        if (!room || room.state.phase !== 'game') return;
        const now = serverNow(db);
        const updates: Record<string, unknown> = {};
        for (const t of activeTeamIds(room)) {
          const ts = room.teamState[t];
          let scoreInLongEnough = false;
          if (ts?.phase === 'playing' && teamRoundDone(room, t)) {
            const key = `${ts.roundId}:${ts.attempt}`;
            const seen = scoreInSince.current.get(t);
            if (seen?.key !== key) scoreInSince.current.set(t, { key, at: now });
            else scoreInLongEnough = now - seen.at > SCORE_IN_WAIT_MS;
          }
          Object.assign(updates, buildTeamAuto(room, plan, t, now, { graceMs: gameConfig.submitGraceMs, scoreInLongEnough }));
        }
        await applyUpdates(db, code, updates);

        // 5. Every team played every round: the end (scores + Year Overview).
        const allDone = allTeamsDone(room);
        if (!allDone) sawUnfinished.current = true;
        else if (sawUnfinished.current && room.state.autoAdvance && !room.state.paused) {
          sawUnfinished.current = false;
          await applyUpdates(db, code, buildEndGame());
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
