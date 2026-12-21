// Small pieces used by both host and player screens.
import { useEffect } from 'react';
import type { TeamInfo } from '../core/teams';
import { rankTeams, teamTotals } from '../core/scoring';
import type { Room } from '../core/room';
import { teamIds } from '../core/room';
import type { PlannedRound } from '../core/plan';

export function TeamBadge({ team, big }: { team?: TeamInfo; big?: boolean }) {
  if (!team) return <span className="muted">No team yet</span>;
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6,
        background: team.color, color: '#fff', textShadow: '0 1px 2px #0008',
        border: '3px solid var(--ink)', borderRadius: 999,
        padding: big ? '6px 16px' : '2px 10px', fontWeight: 900, fontSize: big ? 24 : 16,
      }}
    >
      <span aria-hidden>{team.symbol}</span> {team.name}
    </span>
  );
}

export function LetterTile({ letter, size = 56 }: { letter: string; size?: number }) {
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
        width: size, height: size, fontSize: size * 0.6, fontWeight: 900,
        background: 'var(--sun)', border: '3px solid var(--ink)', borderRadius: 12,
        boxShadow: '0 4px 0 var(--ink)',
      }}
    >
      {letter}
    </span>
  );
}

/** Big mm:ss countdown. */
export function Countdown({ ms, paused, size = 48 }: { ms: number; paused?: boolean; size?: number }) {
  const s = Math.ceil(ms / 1000);
  const text = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
  return (
    <span style={{ fontSize: size, fontWeight: 900, fontVariantNumeric: 'tabular-nums', color: s <= 10 && !paused ? 'var(--bad)' : undefined }}>
      {paused ? '⏸ ' : '⏱ '}{text}
    </span>
  );
}

export function useTotals(room: Room, plan: PlannedRound[]) {
  const ids = teamIds(room);
  const totals = teamTotals(ids, room.subs, room.adjust, plan.map((r) => r.slot.id));
  return { totals, ranked: rankTeams(totals) };
}

/** Scoreboard sorted by total. */
export function Scoreboard({ room, plan, big }: { room: Room; plan: PlannedRound[]; big?: boolean }) {
  const { ranked } = useTotals(room, plan);
  const roundId = room.state.roundId;
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {ranked.map((r) => {
        const thisRound = roundId ? room.subs[roundId]?.[r.teamId]?.score : undefined;
        return (
          <div key={r.teamId} className="card row" style={{ padding: big ? 14 : 10, justifyContent: 'space-between' }}>
            <span className="row" style={{ gap: 10 }}>
              <strong style={{ fontSize: big ? 28 : 20, width: 40 }}>#{r.rank}</strong>
              <TeamBadge team={room.teams[r.teamId]} big={big} />
            </span>
            <span style={{ fontSize: big ? 28 : 20, fontWeight: 900 }}>
              {thisRound != null && room.state.phase === 'results' && <span className="muted" style={{ fontSize: '0.7em' }}>+{thisRound} </span>}
              {r.total}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Keep the phone screen awake while mounted (where supported). */
export function useWakeLock() {
  useEffect(() => {
    let lock: { release: () => Promise<void> } | null = null;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<{ release: () => Promise<void> }> } };
    const request = async () => {
      try { if (nav.wakeLock && document.visibilityState === 'visible') lock = await nav.wakeLock.request('screen'); } catch { /* not allowed */ }
    };
    request();
    document.addEventListener('visibilitychange', request);
    return () => {
      document.removeEventListener('visibilitychange', request);
      lock?.release().catch(() => {});
    };
  }, []);
}

export function Center({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 20, gap: 16 }}>
      {children}
    </div>
  );
}
