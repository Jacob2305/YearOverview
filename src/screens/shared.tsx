// Small pieces used by both host and player screens.
import { Component, Suspense, useEffect, type ReactNode } from 'react';
import type { TeamInfo } from '../core/teams';
import { funTitles, rankTeams, teamTotals } from '../core/scoring';
import type { Room } from '../core/room';
import { countedSubs, teamIds, teamLeader } from '../core/room';
import type { PlannedRound } from '../core/plan';
import { gameConfig } from '../config/game.config';
import type { StopRecap } from './Track';

export function TeamBadge({ team, big }: { team?: TeamInfo; big?: boolean }) {
  if (!team) return <span className="muted">No team yet</span>;
  return (
    <span
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 6, maxWidth: '100%', whiteSpace: 'nowrap',
        background: team.color, color: '#fff', textShadow: '0 1px 2px #0008',
        border: '3px solid var(--ink)', borderRadius: 999, boxShadow: '0 2px 0 var(--ink)',
        padding: big ? '6px 16px' : '3px 12px', fontWeight: 900, fontSize: big ? 24 : 16,
      }}
    >
      <span aria-hidden>{team.symbol}</span> {team.name}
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
  const totals = teamTotals(ids, countedSubs(room), room.adjust, plan.map((r) => r.slot.id));
  return { totals, ranked: rankTeams(totals) };
}

/** Scoreboard sorted by total so far (teams can be at different rounds). */
export function Scoreboard({ room, plan, big }: { room: Room; plan: PlannedRound[]; big?: boolean }) {
  const { ranked } = useTotals(room, plan);
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      {ranked.map((r) => {
        const ts = room.teamState[r.teamId];
        const where = !ts ? '' : ts.phase === 'done' ? '✅ Done' : `Stop ${ts.roundIndex + 1}/${plan.length}`;
        return (
          <div key={r.teamId} className="card" style={{ padding: big ? 14 : '8px 12px', display: 'flex', alignItems: 'center', gap: 10, boxShadow: '0 3px 0 var(--ink)' }}>
            <strong style={{ fontSize: big ? 28 : 20, minWidth: 36 }}>#{r.rank}</strong>
            <span style={{ display: 'grid', gap: 2, flex: 1, minWidth: 0, justifyItems: 'start' }}>
              <TeamBadge team={room.teams[r.teamId]} big={big} />
              {where && <span className="muted" style={{ fontSize: big ? 20 : 16 }}>{where}</span>}
            </span>
            <span style={{ fontSize: big ? 28 : 22, fontWeight: 900, fontVariantNumeric: 'tabular-nums' }}>{r.total}</span>
          </div>
        );
      })}
    </div>
  );
}

/** What a team got at a stop (for the trail and the Year Overview). */
export function teamRecap(room: Room, teamId: string, roundId: string): StopRecap {
  const sub = countedSubs(room)[roundId]?.[teamId];
  const saved = room.stats[roundId]?.[teamId];
  const ts = room.teamState[teamId];
  const skipped = !sub && !!ts?.skipped && ts.roundId === roundId;
  return { score: sub?.score, detail: sub?.detail, awards: saved?.latest?.awards, skipped };
}

/** "👑 " in front of a team leader's name (the leader the host picked, or the first to join). */
export function crown(room: Room, teamId: string | null | undefined, uid: string): string {
  return teamId && teamLeader(room, teamId) === uid ? '👑 ' : '';
}

const MEDALS = ['🥇', '🥈', '🥉'];

/** The final scoreboard: rank (🥇🥈🥉 then #4…), team, fun title and total. */
export function FinalScores({ room, plan, big, highlight }: { room: Room; plan: PlannedRound[]; big?: boolean; highlight?: string | null }) {
  const { ranked } = useTotals(room, plan);
  const titles = funTitles(ranked, gameConfig.titles);
  return (
    <div style={{ display: 'grid', gap: big ? 12 : 8, width: '100%' }}>
      {ranked.map((r) => {
        const medal = <strong style={{ fontSize: big ? 34 : 22, minWidth: big ? 52 : undefined }}>{MEDALS[r.rank - 1] ?? `#${r.rank}`}</strong>;
        const total = <strong style={{ fontSize: big ? 34 : 24, fontVariantNumeric: 'tabular-nums' }}>{r.total}</strong>;
        const style = { borderColor: room.teams[r.teamId]?.color, borderWidth: r.teamId === highlight ? 6 : 3 };
        // Big screen: one line per team (medal, team, fun title, total) so 6 teams fit a 720p screen.
        if (big) {
          return (
            <div key={r.teamId} className="card pop" style={{ ...style, padding: '10px 18px', display: 'flex', alignItems: 'center', gap: 14 }}>
              {medal}
              <TeamBadge team={room.teams[r.teamId]} big />
              <div style={{ flex: 1, fontWeight: 800, fontSize: 24, textAlign: 'center' }}>{titles[r.teamId]}</div>
              {total}
            </div>
          );
        }
        return (
          <div key={r.teamId} className="card pop" style={{ ...style, display: 'grid', gap: 4, padding: 10 }}>
            <div className="row" style={{ justifyContent: 'space-between', gap: 8, flexWrap: 'nowrap' }}>
              <span className="row" style={{ gap: 10, flexWrap: 'nowrap', minWidth: 0 }}>
                {medal}
                <TeamBadge team={room.teams[r.teamId]} />
              </span>
              {total}
            </div>
            <div style={{ fontWeight: 800, fontSize: 17 }}>{titles[r.teamId]}</div>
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
    <div style={{ minHeight: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 'calc(20px + var(--safe-top)) 20px calc(20px + var(--safe-bottom))', gap: 16 }}>
      {children}
    </div>
  );
}

/**
 * Wrap anything that renders a round's Game or Lab: round code is downloaded
 * when needed (ui/lazy.ts), so show "Loading…" meanwhile, and a retry button
 * if the download fails.
 */
export function RoundLoader({ children }: { children: ReactNode }) {
  return (
    <LoadErrorBoundary>
      <Suspense fallback={<Center><div style={{ fontSize: 48 }}>⏳</div><strong>Loading…</strong></Center>}>{children}</Suspense>
    </LoadErrorBoundary>
  );
}

class LoadErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch(e: unknown) { console.error('Round failed to load or crashed', e); }
  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <Center>
        <div style={{ fontSize: 48 }}>📶</div>
        <strong>This round could not load.</strong>
        <p>Check the Wi-Fi, then try again.</p>
        <button onClick={() => window.location.reload()}>↻ Try again</button>
      </Center>
    );
  }
}
