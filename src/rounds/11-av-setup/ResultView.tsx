// Results screen (host and phones): finished teams by finish time, then the
// rest by how many boxes they had, with each team's awards. Small and eager.
import type { TeamRoundResult } from '../types';
import type { AvContent } from './content';

const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;

export function ResultView({ content: c, results }: { content: AvContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.latest ?? r.best }))
    .filter((x) => x.res)
    .map(({ r, res }) => ({ r, res: res!, done: res!.stats?.done === 1, sec: res!.stats?.finishSec ?? 0, reqs: res!.stats?.reqs ?? 0, kazoo: res!.stats?.kazooSec ?? 0 }))
    .sort((a, b) => Number(b.done) - Number(a.done) || (a.done ? a.sec - b.sec : b.reqs - a.reqs));
  // The owner's line, big, at the top of the results (the leader's "Back to the map" is under it on phones).
  const line = <div style={{ fontSize: 'clamp(22px, 2.4vw, 40px)', fontWeight: 900, textAlign: 'center', lineHeight: 1.2 }}>🎛️ {c.text.doneLine.replace(/\*/g, '')}</div>;
  if (!rows.length) return line;
  const longest = rows.reduce((m, x) => (x.kazoo > m.kazoo ? x : m), rows[0]);
  return (
    <div style={{ display: 'grid', gap: 10, fontSize: 'clamp(18px, 1.8vw, 30px)' }}>
      {line}
      {rows.map(({ r, res, done, sec, reqs }, i) => (
        <div key={r.teamId} style={{ borderTop: i ? '2px solid rgba(59,42,32,0.2)' : undefined, paddingTop: i ? 6 : 0 }}>
          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
            <strong>{i + 1}.</strong>
            <span><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
            <strong>{done ? `✅ AV done in ${mmss(sec)}` : `${reqs}/6 ready`}</strong>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px', fontSize: 'max(16px, 0.85em)' }}>
            {longest.kazoo > 0 && longest.r.teamId === r.teamId && <strong>🏆🎺 Longest kazoo: {longest.kazoo} s</strong>}
            {(res.awards ?? []).filter((a) => !a.startsWith('⚡') && !(a.startsWith('🎺') && longest.kazoo > 0 && longest.r.teamId === r.teamId)).map((a) => <span key={a}>{a}</span>)}
          </div>
        </div>
      ))}
    </div>
  );
}
