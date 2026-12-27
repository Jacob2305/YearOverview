// Results screen (host and phones): the four newcomers' names, then each team's score.
// Sizes are in em, so a bigger screen font (e.g. on the host TV) makes everything bigger.
import type { TeamRoundResult } from '../types';
import type { NewcomersContent } from './content';
import { Avatar } from './parts';

export function ResultView({ content: c, results }: { content: NewcomersContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.best ?? r.latest }))
    .filter((x) => x.res)
    .sort((a, b) => b.res!.score - a.res!.score);
  return (
    <div style={{ display: 'grid', gap: '0.6em', width: '100%', maxWidth: '36em', margin: '0 auto' }}>
      <div style={{ display: 'flex', gap: '0.5em', justifyContent: 'center', flexWrap: 'wrap' }}>
        {c.newcomers.map((n) => (
          <div key={n.id} style={{ width: '4.5em', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2em', textAlign: 'center' }}>
            <Avatar person={n} showPhoto size="3.2em" />
            <strong style={{ overflowWrap: 'anywhere' }}>{n.name}</strong>
          </div>
        ))}
      </div>
      {rows.length ? rows.map(({ r, res }) => (
        <div key={r.teamId} style={{ display: 'flex', gap: '0.5em', alignItems: 'baseline', flexWrap: 'wrap',
          padding: '0.3em 0.6em', borderRadius: 12, background: '#fff8e6', border: '2px solid var(--ink)' }}>
          <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
          {res!.detail && <span style={{ opacity: 0.75 }}>{res!.detail}</span>}
          <strong style={{ fontSize: '1.15em' }}>{res!.score}</strong>
        </div>
      )) : <p style={{ margin: 0, textAlign: 'center' }}>{c.text.noScores}</p>}
    </div>
  );
}
