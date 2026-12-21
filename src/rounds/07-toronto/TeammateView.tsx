import type { CSSProperties } from 'react';
import type { TorontoContent } from './content';

// Shown on teammates' phones: don't peek, watch the actor!
export function TeammateView({ content }: { content: TorontoContent; seed: string }) {
  const cats = Object.values(content.categories);
  return (
    <div style={wrap}>
      <div className="card" style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 360 }}>
        <div style={{ fontSize: 26, fontWeight: 900 }}>{content.teammateTitle}</div>
        <div style={{ fontSize: 22, fontWeight: 700 }}>{content.teammateText}</div>
        <div style={{ fontSize: 17, color: 'var(--muted)' }}>{content.teammateHint}</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap' }}>
          {cats.map((c) => (
            <div key={c.label} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', fontSize: 16, fontWeight: 700 }}>
              <span style={{ fontSize: 44, lineHeight: 1.1 }}>{c.emoji}</span>
              {c.label}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

const wrap: CSSProperties = {
  minHeight: '100%',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: 16,
  fontFamily: 'var(--font)',
  color: 'var(--ink)',
};
