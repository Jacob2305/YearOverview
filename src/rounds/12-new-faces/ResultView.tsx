import { useState, type CSSProperties } from 'react';
import type { NewFacesContent } from './content';

// Host screen after the round: a big welcome with every newcomer.
export function ResultView({ content }: { content: NewFacesContent }) {
  return (
    <div className="card" style={{ maxWidth: 520, margin: '0 auto', textAlign: 'center' }}>
      <h2>{content.resultTitle} 👋</h2>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' }}>
        {content.newcomers.map((n, i) => (
          <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, width: 120 }}>
            <Face photo={n.photo} />
            <span style={{ fontWeight: 800, fontSize: 16 }}>{n.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function Face({ photo }: { photo: string }) {
  const [failed, setFailed] = useState(false);
  if (!photo || failed) return <span style={{ ...face, fontSize: 40 }}>🙂</span>;
  return <img src={photo} alt="" style={{ ...face, objectFit: 'cover' }} onError={() => setFailed(true)} />;
}

const face: CSSProperties = {
  width: 72,
  height: 72,
  borderRadius: '50%',
  border: '3px solid var(--ink)',
  background: '#fff7ec',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
};
