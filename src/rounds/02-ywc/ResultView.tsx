import { useState, type CSSProperties } from 'react';
import type { YwcContent } from './content';

// Host results screen: every photo with its answer.
export function ResultView({ content }: { content: YwcContent }) {
  const [broken, setBroken] = useState<Set<number>>(new Set()); // photos that failed to load
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))', gap: 10 }}>
      {content.photos.map((p, i) => (
        <div key={i} className="card" style={{ padding: 8, textAlign: 'center' }}>
          <div style={thumb}>
            {p.photo && !broken.has(i) ? (
              <img
                src={p.photo}
                alt=""
                onError={() => setBroken((b) => new Set(b).add(i))}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            ) : (
              <div style={{ ...center, background: p.placeholderBg, fontSize: 56 }}>{p.placeholderEmoji}</div>
            )}
          </div>
          <div style={{ fontWeight: 900, fontSize: 18, marginTop: 6 }}>
            {i + 1}. {p.answer}
          </div>
        </div>
      ))}
    </div>
  );
}

const thumb: CSSProperties = {
  width: '100%',
  aspectRatio: '1 / 1',
  overflow: 'hidden',
  borderRadius: 10,
  border: '3px solid var(--ink)',
};
const center: CSSProperties = {
  width: '100%',
  height: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
