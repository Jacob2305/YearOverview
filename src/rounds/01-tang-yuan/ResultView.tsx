// Results screen (host and phones): every team's kitchen score, ranked.
// Small and eager (no canvas), so it loads with the round list.
// Text grows with the space it gets: 16px on a phone, up to 30px on a TV.
import type { CSSProperties } from 'react';
import type { TeamRoundResult } from '../types';
import type { TangYuanContent } from './content';

const stat = (r: TeamRoundResult['best'], k: string) => r?.stats?.[k];
const stars = (n = 0) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 3 - n));

export function ResultView({ content, results }: { content: TangYuanContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .filter((r) => r.best || r.latest)
    .map((r) => ({ r, best: stat(r.best, 'points') ?? r.best?.score ?? 0 }))
    .sort((a, b) => b.best - a.best);
  if (!rows.length) return <p style={{ fontSize: 18, margin: 0 }}>{content.title}: no scores yet.</p>;
  let rank = 0, prev = Infinity;
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={s.list}>
        {rows.map(({ r, best }, i) => {
          if (best < prev) { rank = i + 1; prev = best; }
          const latest = r.latest;
          const showLatest = latest && (stat(latest, 'points') !== best || latest !== r.best);
          const starCount = stat(r.best, 'stars') ?? 0;
          return (
            <div key={r.teamId} style={{ ...s.row, borderLeftColor: r.color }}>
              <span style={s.rank}>{rank}</span>
              <div style={{ minWidth: 0 }}>
                <div style={s.team}><span style={{ color: r.color }}>{r.symbol}</span> {r.name}</div>
                <div style={s.small}>
                  <span style={s.nowrap}>✓ {stat(r.best, 'served') ?? '–'} {content.text.served}</span> · <span style={s.nowrap}>✗ {stat(r.best, 'missed') ?? '–'} {content.text.missed}</span>
                  {showLatest && <> · <span style={s.nowrap}>latest {stat(latest, 'points') ?? latest?.score ?? 0}</span></>}
                </div>
              </div>
              <div style={{ textAlign: 'right' }}>
                <div style={s.score}>{best} {content.text.pts}</div>
                <div style={s.stars} aria-label={`${starCount} stars`}>{stars(starCount)}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  list: { display: 'grid', gap: '0.4em', fontSize: 'clamp(16px, 3cqi, 30px)', lineHeight: 1.25, textAlign: 'left' },
  row: {
    display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: '0 0.6em',
    padding: '0.35em 0.6em', background: '#fffdf6', border: '3px solid #3b2a20', borderLeftWidth: '0.45em', borderRadius: 12,
  },
  rank: { fontWeight: 900, fontSize: '1.3em', minWidth: '1em', textAlign: 'center' },
  team: { fontWeight: 900, overflowWrap: 'anywhere' },
  small: { fontSize: 'max(16px, 0.8em)', opacity: 0.8 },
  score: { fontWeight: 900, fontSize: '1.15em', whiteSpace: 'nowrap' },
  stars: { color: '#d99a00', whiteSpace: 'nowrap', letterSpacing: 2 },
  nowrap: { whiteSpace: 'nowrap' },
};
