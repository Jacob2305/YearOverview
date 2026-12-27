// Results screen (host and phones): teams ranked by score, each player's line
// underneath, and the team with the fewest couch turns. Small and eager.
// Text grows with the space it gets: 16px on a phone, up to 30px on a TV.
import type { CSSProperties } from 'react';
import type { TeamRoundResult } from '../types';
import type { YwcContent } from './content';

export function ResultView({ content: c, results }: { content: YwcContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.best ?? r.latest }))
    .filter((x) => x.res)
    .map(({ r, res }) => ({ r, res: res!, score: res!.score }))
    .sort((a, b) => b.score - a.score);
  if (!rows.length) return <p style={{ fontSize: 18, margin: 0 }}>“{c.theme.tagline}” · {c.text.noScores}</p>;
  const turns = rows.map((x) => x.res.stats?.bestTurns ?? 0).filter((t) => t > 0);
  const fewest = turns.length ? Math.min(...turns) : 0;
  const fewestTeams = rows.filter((x) => fewest && x.res.stats?.bestTurns === fewest).map((x) => `${x.r.symbol} ${x.r.name}`);
  let rank = 0, prev = -1;
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={s.list}>
        <div style={s.tagline}>“{c.theme.tagline}”</div>
        {fewest > 0 && <div style={{ textAlign: 'center' }}>{c.text.fewestTurns}: <strong>{fewest}</strong> · {fewestTeams.join(', ')}</div>}
        {rows.map(({ r, res, score }, i) => {
          if (score !== prev) { rank = i + 1; prev = score; }
          return (
            <div key={r.teamId} style={{ ...s.row, borderLeftColor: r.color }}>
              <span style={s.rank}>{rank}</span>
              <div style={{ minWidth: 0 }}>
                <div style={s.team}><span style={{ color: r.color }}>{r.symbol}</span> {r.name}</div>
                {res.detail && <div style={s.small}>{res.detail}</div>}
              </div>
              <div style={s.score}>{score}</div>
              {!!res.awards?.length && (
                <div style={s.awards}>
                  {res.awards.map((a, i) => <span key={`${i}-${a}`}>{a}</span>)}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  list: { display: 'grid', gap: '0.4em', fontSize: 'clamp(16px, 3cqi, 30px)', lineHeight: 1.25, textAlign: 'left' },
  tagline: { fontWeight: 900, fontSize: '1.15em', textAlign: 'center' },
  row: {
    display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: '0.15em 0.6em',
    padding: '0.35em 0.6em', background: '#fffdf6', border: '3px solid #3b2a20', borderLeftWidth: '0.45em', borderRadius: 12,
  },
  rank: { fontWeight: 900, fontSize: '1.3em', minWidth: '1em', textAlign: 'center' },
  team: { fontWeight: 900, overflowWrap: 'anywhere' },
  small: { fontSize: 'max(16px, 0.8em)', opacity: 0.8 },
  score: { fontWeight: 900, fontSize: '1.3em', whiteSpace: 'nowrap' },
  awards: { gridColumn: '2 / -1', display: 'flex', flexWrap: 'wrap', gap: '0 1em', fontSize: 'max(16px, 0.8em)' },
};
