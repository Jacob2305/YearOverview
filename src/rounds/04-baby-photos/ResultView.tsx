import { useState, type CSSProperties } from 'react';
import type { BabyPhotosContent } from './content';

// Host screen after the round: every baby photo -> who it really is.
export function ResultView({ content }: { content: BabyPhotosContent }) {
  return (
    <div className="card" style={{ maxWidth: 520, margin: '0 auto' }}>
      <h2 style={{ textAlign: 'center' }}>{content.resultTitle}</h2>
      <div style={{ display: 'grid', gap: 8 }}>
        {content.people.map((p, i) => (
          <div key={i} style={row}>
            <Thumb src={p.babyPhoto} />
            <span style={{ fontSize: 24, fontWeight: 900 }}>→</span>
            <span style={{ fontWeight: 800, fontSize: 18 }}>{p.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Thumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span style={{ ...thumb, fontSize: 32 }}>👶</span>;
  return <img src={src} alt="" style={{ ...thumb, objectFit: 'cover' }} onError={() => setFailed(true)} />;
}

const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: 12 };
const thumb: CSSProperties = {
  width: 56,
  height: 56,
  borderRadius: 12,
  border: '3px solid var(--ink)',
  background: '#fff7ec',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};
