// Results screen (host and phones): teams ranked by their score, with how
// many players passed and each player's points underneath. Never shows any
// answers. Small and eager, so it loads with the round list.
import type { TeamRoundResult } from '../types';
import type { KrillionContent } from './content';

export function ResultView({ content: c, results }: { content: KrillionContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.best ?? r.latest }))
    .filter((x) => x.res)
    .map(({ r, res }) => ({ r, res: res!, score: res!.score, pts: res!.stats?.teamPoints ?? 0 }))
    .sort((a, b) => b.score - a.score || b.pts - a.pts);
  if (!rows.length) return <p style={{ fontSize: 18 }}>{c.title}: {c.text.noScores}</p>;
  let rank = 0, prev = '';
  return (
    <div style={{ display: 'grid', gap: 10, fontSize: 'clamp(18px, 1.8vw, 30px)' }}>
      <div style={{ fontSize: 'max(16px, 0.8em)', opacity: 0.8 }}>✅ = {c.passPoints}+ {c.text.pts} ({c.text.statusPassed})</div>
      {rows.map(({ r, res, pts, score }, i) => {
        const key = `${score}|${pts}`;
        if (key !== prev) { rank = i + 1; prev = key; }
        const players = res.stats?.players ?? 0;
        return (
          <div key={r.teamId} style={{ borderTop: i ? '2px solid rgba(59,42,32,0.2)' : undefined, paddingTop: i ? 6 : 0 }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <strong>{rank}.</strong>
              <span><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
              <strong>{players ? `${res.stats?.passed ?? 0}/${players} ${c.text.statusPassed}` : ''}</strong>
              <span style={{ opacity: 0.75 }}>({pts} {c.text.pts})</span>
            </div>
            {!!res.awards?.length && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 16px', fontSize: 'max(16px, 0.85em)' }}>
                {res.awards.map((a) => <span key={a}>{a}</span>)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
