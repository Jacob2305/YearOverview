// The intro card (before the computer turns on), "AV IS DONE!" with a live
// view of the other teams, and the time-up screen.
import { useEffect, useState } from 'react';
import type { NetTeam, RoundNet } from '../../types';
import { REQ_IDS, type AvContent } from '../content';
import { normalize, reqs, settle } from '../logic/pc';
import { mmss } from '../logic/scoring';
import type { PC } from '../logic/types';
import { PC_KEY } from '../sync';
import { Blast } from './parts';

export function Intro({ c, leftMs, ready, readyCount, onReady }: { c: AvContent; leftMs: number; ready: boolean; readyCount: { ready: number; total: number }; onReady: () => void }) {
  const t = c.text;
  return (
    <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 12, display: 'flex' }}>
      {/* margin auto = centred when there is room, scrolls (not clipped) when there is not */}
      <div style={{ margin: 'auto', width: '100%', maxWidth: 520, display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'center', textAlign: 'center' }}>
      <h2 style={{ margin: 0, fontSize: 24 }}>{t.introTitle}</h2>
      <div style={{ fontSize: 20, fontWeight: 800, background: '#fff', color: '#222', borderRadius: 14, padding: '8px 12px', border: '3px solid var(--ink)' }}>🎯 {t.goal}</div>
      <div style={{ fontSize: 18 }}>{t.sharedNote}</div>
      <div style={{ fontSize: 20, background: '#e8505b', borderRadius: 14, padding: '6px 12px' }}><Blast text={t.soundBlast} /></div>
      <div style={{ fontSize: 20, fontWeight: 900 }}>📢 {t.soundUp}</div>
      <button onClick={onReady} disabled={ready} style={{ fontSize: 22, padding: '12px 28px', background: ready ? '#b8f5c9' : undefined }}>
        {ready ? t.readyDone : t.ready}
      </button>
      <div style={{ fontSize: 16 }}>{t.skipNote.replace('{n}', String(readyCount.ready)).replace('{total}', String(readyCount.total))}</div>
      <div style={{ fontWeight: 900, fontSize: 18 }}>{t.startsIn} {Math.max(0, Math.ceil(leftMs / 1000))}…</div>
      </div>
    </div>
  );
}

/** One team's six boxes, small. */
function MiniBoxes({ done }: { done: boolean[] }) {
  return <span aria-label={`${done.filter(Boolean).length} of 6`}>{done.map((d, i) => <span key={i} style={{ marginLeft: 2 }}>{d ? '✅' : <span className="av-chk" />}</span>)}</span>;
}

export function Done({ c, pc, net, now }: { c: AvContent; pc: PC; net: RoundNet; now: number }) {
  const t = c.text;
  // Live view of the other teams (only shown after we are done).
  const [others, setOthers] = useState<Record<string, PC>>({});
  const [teams] = useState<NetTeam[]>(() => net.teams.filter((x) => x.id !== net.me.teamId));
  useEffect(() => {
    const stops = teams.map((team) => net.onShared(team.id, (shared) => {
      const raw = shared[PC_KEY];
      if (raw) setOthers((o) => ({ ...o, [team.id]: normalize(raw) }));
    }));
    return () => stops.forEach((s) => s());
  }, [net, teams]);

  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8, padding: 10, textAlign: 'center' }}>
      <div style={{ fontSize: 44 }} aria-hidden>🎛️🎉⛪</div>
      <div style={{ fontSize: 40, fontWeight: 900, color: '#ffd76a', textShadow: '0 3px 0 #000', animation: 'av-big 0.6s ease-out both' }}>{t.avDone}</div>
      <div style={{ fontSize: 20, fontWeight: 800 }}>{t.doneIn} {mmss(pc.fin)}</div>
      <div style={{ fontSize: 20, fontWeight: 700 }}>{t.doneLine.split('*').map((part, i) => (i % 2 ? <em key={i}>{part}</em> : part))}</div>
      {teams.length > 0 && (
        <div style={{ width: '100%', maxWidth: 520, flex: '0 1 auto', minHeight: 0, overflowY: 'auto', touchAction: 'pan-y', background: 'rgba(255,255,255,0.1)', borderRadius: 12, padding: 8, textAlign: 'left' }}>
          <div style={{ fontWeight: 900, marginBottom: 4 }}>{t.otherTeams}</div>
          {teams.map((team) => {
            const o = others[team.id] ? settle(others[team.id], now) : null;
            const r = o ? reqs(o) : null;
            const boxes = REQ_IDS.map((id) => !!o && (o.fin >= 0 || !!r?.[id]));
            return (
              <div key={team.id} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', borderTop: '1px solid rgba(255,255,255,0.15)', flexWrap: 'wrap' }}>
                <span style={{ color: team.color, fontWeight: 900 }} aria-hidden>{team.symbol}</span>
                <span style={{ flex: 1, minWidth: 90, fontWeight: 800 }}>{team.name}</span>
                <MiniBoxes done={boxes} />
                {o && o.fin >= 0 && <strong>✅ {mmss(o.fin)}</strong>}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function TimeUp({ c, count }: { c: AvContent; count: number }) {
  return (
    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 10, padding: 16, textAlign: 'center' }}>
      <div style={{ fontSize: 30, fontWeight: 900 }}>{c.text.timeUpTitle}</div>
      <div style={{ fontSize: 20 }}>{c.text.timeUpSub(count)}</div>
    </div>
  );
}
