// Results screen (host and phones): teams ranked by score, with their strikes
// and spares and the "🎳 Strike!" awards. Sizes are in em, so a bigger screen
// font (e.g. on the host TV) makes everything bigger.
import type { TeamRoundResult } from '../types';
import type { NewFacesContent } from './content';

export function ResultView({ content: c, results }: { content: NewFacesContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.best ?? r.latest }))
    .filter((x) => x.res)
    .map(({ r, res }) => ({ r, res: res!, score: res!.score }))
    .sort((a, b) => b.score - a.score);
  if (!rows.length) return <p style={{ margin: 0, textAlign: 'center' }}>{c.title}: {c.text.noScores}</p>;
  let rank = 0, prev = -1;
  return (
    <div style={{ display: 'grid', gap: '0.6em', width: '100%', maxWidth: '36em', margin: '0 auto' }}>
      <div style={{ fontWeight: 900, fontSize: '1.15em', textAlign: 'center' }}>👋 {c.text.welcome}</div>
      {rows.map(({ r, res, score }, i) => {
        if (score !== prev) { rank = i + 1; prev = score; }
        const s = res.stats ?? {};
        return (
          <div key={r.teamId} style={{ padding: '0.3em 0.6em', borderRadius: 12, background: '#fff1d6', border: '2px solid var(--ink)' }}>
            <div style={{ display: 'flex', gap: 8, alignItems: 'baseline', flexWrap: 'wrap' }}>
              <strong>{rank}.</strong>
              <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
              <span>🎳 {s.strikes ?? 0} · ✨ {s.spares ?? 0}</span>
              <strong style={{ fontSize: '1.15em' }}>{score}</strong>
            </div>
            {!!res.awards?.length && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0 1em', fontSize: '0.9em' }}>
                {res.awards.map((a) => <span key={a}>{a}</span>)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
