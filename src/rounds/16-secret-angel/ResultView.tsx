// Results screen (host and phones): the photo with the glasses already on,
// the caption, then each team's score. Sizes are in em, so a bigger screen
// font (e.g. on the host TV) makes everything bigger.
import type { TeamRoundResult } from '../types';
import type { SecretAngelContent } from './content';
import { GlassesPhoto } from './parts';

export function ResultView({ content: c, results }: { content: SecretAngelContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .map((r) => ({ r, res: r.best ?? r.latest }))
    .filter((x) => x.res)
    .sort((a, b) => b.res!.score - a.res!.score);
  return (
    <div style={{ display: 'grid', gap: '0.6em', width: '100%', maxWidth: '36em', margin: '0 auto' }}>
      <div style={{ width: 'min(100%, 15em)', margin: '0 auto', display: 'grid', gap: '0.4em', textAlign: 'center' }}>
        <GlassesPhoto src={c.photo} alt={c.caption} aspect={c.photoAspect} spot={c.glasses} spotNoPhoto={c.glassesNoPhoto} showGlasses />
        <strong style={{ fontSize: '1.15em' }}>{c.caption}</strong>
      </div>
      {rows.length ? rows.map(({ r, res }) => (
        <div key={r.teamId} style={{ display: 'flex', gap: '0.5em', alignItems: 'baseline', flexWrap: 'wrap',
          padding: '0.3em 0.6em', borderRadius: 12, background: '#f3edff', border: '2px solid var(--ink)' }}>
          <span style={{ flex: 1, minWidth: 0 }}><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> {r.name}</span>
          {res!.detail && <span style={{ opacity: 0.75 }}>{res!.detail}</span>}
          <strong style={{ fontSize: '1.15em' }}>{res!.score}</strong>
        </div>
      )) : <p style={{ margin: 0, textAlign: 'center' }}>{c.text.noScores}</p>}
    </div>
  );
}
