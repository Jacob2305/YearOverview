// Results screen (host and phones): both babies (the "after" photos) with
// their names, then each team's score. Sizes are in em, so a bigger screen
// font (e.g. on the host TV) makes everything bigger.
import type { TeamRoundResult } from '../types';
import type { BabiesContent } from './content';
import { Photo } from './parts';

export function ResultView({ content: c, results }: { content: BabiesContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.best ?? r.latest }))
    .filter((x) => x.res)
    .sort((a, b) => b.res!.score - a.res!.score);
  return (
    <div style={{ display: 'grid', gap: '0.6em', width: '100%', maxWidth: '36em', margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: '0.6em', justifyContent: 'center' }}>
        {c.babies.map((b) => (
          <div key={b.id} style={{ flex: '0 1 11em', minWidth: 0, display: 'grid', gap: '0.25em', textAlign: 'center' }}>
            <Photo src={b.photoAfter} alt={b.name} />
            <strong style={{ fontSize: '1.15em' }}>{b.name}</strong>
          </div>
        ))}
      </div>
      {rows.length ? rows.map(({ r, res }) => (
        <div key={r.teamId} style={{ display: 'flex', gap: '0.5em', alignItems: 'baseline', flexWrap: 'wrap',
          padding: '0.3em 0.6em', borderRadius: 12, background: '#fff1f6', border: '2px solid var(--ink)' }}>
          <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
          {res!.detail && <span style={{ opacity: 0.75 }}>{res!.detail}</span>}
          <strong style={{ fontSize: '1.15em' }}>{res!.score}</strong>
        </div>
      )) : <p style={{ margin: 0, textAlign: 'center' }}>{c.text.noScores}</p>}
    </div>
  );
}
