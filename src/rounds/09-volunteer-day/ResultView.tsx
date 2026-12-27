// Results screen (host and phones): every team's garden, ranked, with awards.
// Small and eager (no canvas), so it loads with the round list.
import type { TeamRoundResult } from '../types';
import type { VolunteerDayContent } from './content';

type R = TeamRoundResult['best'];
const stat = (r: R, k: string) => r?.stats?.[k];
const pointsOf = (r: R) => stat(r, 'points') ?? r?.score ?? 0;

export function ResultView({ content: c, results }: { content: VolunteerDayContent; seed: string; results?: TeamRoundResult[] }) {
  const rows = (results ?? [])
    .filter((r) => r.best || r.latest)
    .map((r) => ({ r, best: pointsOf(r.best ?? r.latest) }))
    .sort((a, b) => b.best - a.best);
  if (!rows.length) return <p style={{ fontSize: 18 }}>{c.title}: {c.text.noScores}</p>;
  let rank = 0, prev = Infinity;
  return (
    <div style={{ display: 'grid', gap: 10, fontSize: 'clamp(18px, 1.8vw, 30px)' }}>
      {rows.map(({ r, best }, i) => {
        if (best < prev) { rank = i + 1; prev = best; }
        const b = r.best ?? r.latest;
        const latest = r.latest;
        const showLatest = latest && latest !== r.best && pointsOf(latest) !== best;
        const lines = latest?.awards ?? b?.awards ?? [];
        return (
          <div key={r.teamId} style={{ borderTop: i ? '2px solid rgba(59,42,32,0.2)' : undefined, paddingTop: i ? 6 : 0 }}>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '2px 12px', alignItems: 'baseline' }}>
              <strong style={{ minWidth: '1.4em' }}>{rank}.</strong>
              <span><span style={{ color: r.color, fontWeight: 900 }}>{r.symbol}</span> <strong>{r.name}</strong></span>
              <strong>⭐ {best} {c.text.pts}</strong>
              <span>🌳 {stat(b, 'finished') ?? '–'} {c.text.trees}</span>
              <span>🪵 {stat(b, 'lost') ?? '–'} {c.text.lost}</span>
              {showLatest && <span style={{ opacity: 0.75 }}>(latest {pointsOf(latest)})</span>}
            </div>
            {lines.length > 0 && (
              <div style={{ fontSize: 'max(16px, 0.85em)', paddingLeft: '2em', lineHeight: 1.3 }}>
                {lines.map((a) => <div key={a}>{a}</div>)}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
