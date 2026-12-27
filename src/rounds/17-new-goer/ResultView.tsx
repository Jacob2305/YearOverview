// Results screen (host and phones): "No points, just for funzies" and how many
// on each team answered. No photo here: everyone just saw it (owner: showing it
// again, bigger, was awkward). Sizes are in em, so a bigger screen
// font (e.g. on the host TV) makes everything bigger.
import type { TeamRoundResult } from '../types';
import type { NewGoerContent } from './content';

export function ResultView({ content: c, results }: { content: NewGoerContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? []).map((r) => ({ r, res: r.latest ?? r.best })).filter((x) => x.res);
  return (
    <div style={{ display: 'grid', gap: '0.6em', width: '100%', maxWidth: '36em', margin: '0 auto' }}>
      <strong style={{ textAlign: 'center', fontSize: '1.15em' }}>{c.text.justForFun}</strong>
      {rows.map(({ r, res }) => (
        <div key={r.teamId} style={{ display: 'flex', gap: '0.5em', alignItems: 'baseline', flexWrap: 'wrap',
          padding: '0.3em 0.6em', borderRadius: 12, background: '#fff1e3', border: '2px solid var(--ink)' }}>
          <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
          {res!.detail && <span style={{ opacity: 0.75 }}>{res!.detail}</span>}
        </div>
      ))}
    </div>
  );
}
