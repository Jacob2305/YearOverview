// Results screen (host and phones): teams ranked by average points per turn,
// with their totals and fun awards, then the closing verse. Small and eager.
// Text grows with the space it gets: 16px on a phone, up to 30px on a TV.
import type { CSSProperties } from 'react';
import type { TeamRoundResult } from '../types';
import type { TorontoContent } from './content';

export function ResultView({ content: c, results }: { content: TorontoContent; seed: string; results?: TeamRoundResult[] }) {
  const t = c.text;
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.latest ?? r.best }))
    .filter((x) => x.res)
    .map(({ r, res }) => ({ r, res: res!, avg: res!.stats?.avg ?? 0, pts: res!.stats?.points ?? 0 }))
    .sort((a, b) => b.avg - a.avg || b.pts - a.pts);
  let rank = 0, prev = Infinity;
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={s.list}>
        {!rows.length && <p style={{ margin: 0 }}>{c.title}: {t.noScores}</p>}
        {rows.map(({ r, res, avg, pts }, i) => {
          if (avg < prev) { rank = i + 1; prev = avg; }
          return (
            <div key={r.teamId} style={{ ...s.row, borderLeftColor: r.color }}>
              <span style={s.rank}>{rank}</span>
              <div style={{ minWidth: 0 }}>
                <div style={s.team}><span style={{ color: r.color }}>{r.symbol}</span> {r.name}</div>
                <div style={s.small}>
                  <span style={s.nowrap}>{avg} {t.perTurn}</span> · <span style={s.nowrap}>{res.stats?.turns ?? 0} {t.turns}</span>
                </div>
              </div>
              <div style={s.score}>{pts} {t.pts}</div>
              {!!res.awards?.length && (
                <div style={s.awards}>
                  {res.awards.map((a) => <span key={a}>{a}</span>)}
                </div>
              )}
            </div>
          );
        })}
        <div style={s.verse}>
          <strong>“{t.endCard}”</strong> <span style={s.nowrap}>{t.endRef}</span>
        </div>
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  list: { display: 'grid', gap: '0.4em', fontSize: 'clamp(16px, 3cqi, 30px)', lineHeight: 1.25, textAlign: 'left' },
  row: {
    display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: '0.15em 0.6em',
    padding: '0.35em 0.6em', background: '#fffdf6', border: '3px solid #3b2a20', borderLeftWidth: '0.45em', borderRadius: 12,
  },
  rank: { fontWeight: 900, fontSize: '1.3em', minWidth: '1em', textAlign: 'center' },
  team: { fontWeight: 900, overflowWrap: 'anywhere' },
  small: { fontSize: 'max(16px, 0.8em)', opacity: 0.8 },
  score: { fontWeight: 900, fontSize: '1.15em', whiteSpace: 'nowrap' },
  awards: { gridColumn: '2 / -1', display: 'flex', flexWrap: 'wrap', gap: '0 1em', fontSize: 'max(16px, 0.8em)' },
  verse: { textAlign: 'center', marginTop: '0.2em', padding: '0.5em', borderRadius: 12, background: '#f6e7c1', color: '#3b2a20' },
  nowrap: { whiteSpace: 'nowrap' },
};
