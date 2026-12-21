import type { TorontoContent } from './content';

// Host results screen: a short summary of the clue mix.
export function ResultView({ content }: { content: TorontoContent }) {
  const keys = Object.keys(content.categories) as (keyof typeof content.categories)[];
  return (
    <div style={{ textAlign: 'center', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <div style={{ fontSize: 20, fontWeight: 900, marginBottom: 8 }}>{content.resultTitle}</div>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 16, flexWrap: 'wrap', fontSize: 18 }}>
        {keys.map((k) => {
          const c = content.categories[k];
          const n = content.clues.filter((cl) => cl.category === k).length;
          return (
            <span key={k}>
              {c.emoji} {c.label}: {n}
            </span>
          );
        })}
      </div>
    </div>
  );
}
