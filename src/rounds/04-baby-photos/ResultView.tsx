import { useState, type CSSProperties } from 'react';
import type { BabyPhotosContent } from './content';

// Results (host and phones): every baby photo -> who it really is.
// Text and photos grow with the space: phone-sized on a phone, big on a TV.
export function ResultView({ content }: { content: BabyPhotosContent }) {
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={wrap}>
        <h2 style={{ textAlign: 'center', margin: 0, fontSize: '1.3em' }}>{content.resultTitle}</h2>
        <div style={grid}>
          {content.people.map((p, i) => (
            <div key={i} style={row}>
              <Thumb src={p.babyPhoto} />
              <span style={{ fontSize: '1.3em', fontWeight: 900 }} aria-hidden>→</span>
              <span style={{ fontWeight: 800, overflowWrap: 'anywhere' }}>{p.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function Thumb({ src }: { src: string }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <span style={thumb}><span style={{ fontSize: '1.8em' }}>👶</span></span>;
  return <img src={src} alt="" style={{ ...thumb, objectFit: 'cover' }} onError={() => setFailed(true)} />;
}

const wrap: CSSProperties = { display: 'grid', gap: '0.5em', fontSize: 'clamp(16px, 3cqi, 30px)', lineHeight: 1.25 };
// One column on a phone, two or three on a TV.
const grid: CSSProperties = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(12em, 1fr))', gap: '0.5em 1em' };
const row: CSSProperties = { display: 'flex', alignItems: 'center', gap: '0.6em', minWidth: 0 };
const thumb: CSSProperties = {
  width: '3.2em',
  height: '3.2em',
  borderRadius: 12,
  border: '3px solid var(--ink)',
  background: '#fff7ec',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
};
