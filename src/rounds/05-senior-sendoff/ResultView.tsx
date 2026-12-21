import type { CSSProperties } from 'react';
import type { SeniorSendoffContent } from './content';

// Hide anything still marked "TODO:" so the host screen looks clean.
const isFilled = (s: string | undefined) => !!s && !s.trim().toUpperCase().startsWith('TODO');

/** Host screen during results: celebrate the seniors and show the META words. */
export function ResultView({ content }: { content: SeniorSendoffContent }) {
  return (
    <div style={styles.wrap}>
      <h2 style={{ textAlign: 'center' }}>{content.resultTitle}</h2>

      <div style={styles.names}>
        {content.seniors.map((s) => (
          <div key={s.name} className="card" style={styles.nameCard}>
            <div style={{ fontSize: 36 }}>🎓</div>
            <div style={styles.name}>
              <span style={styles.initial}>{s.name[0]}</span>
              {s.name.slice(1)}
            </div>
          </div>
        ))}
      </div>

      {content.alsoCelebrating.length > 0 && (
        <div className="card" style={styles.also}>
          <div style={styles.alsoNames}>
            {content.alsoCelebrating.map((n) => (
              <span key={n} style={styles.alsoName}>
                🎓 {n}
              </span>
            ))}
          </div>
          {isFilled(content.alsoCelebratingMessage) && <div style={{ marginTop: 8 }}>{content.alsoCelebratingMessage}</div>}
        </div>
      )}

      <div style={{ textAlign: 'center' }}>
        <b>{content.wordsLabel}</b>
        <div style={styles.words}>
          {content.acceptedWords.map((w) => (
            <span key={w} style={styles.word}>
              {w.toUpperCase()}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

const styles: Record<string, CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', gap: 16, padding: 8 },
  names: { display: 'flex', flexWrap: 'wrap', gap: 12, justifyContent: 'center' },
  nameCard: { minWidth: 120, textAlign: 'center', padding: 12 },
  name: { fontSize: 26, fontWeight: 900 },
  initial: { background: 'var(--sun)', borderRadius: 6, padding: '0 4px', textDecoration: 'underline' },
  also: { textAlign: 'center' },
  alsoNames: { display: 'flex', flexWrap: 'wrap', gap: 16, justifyContent: 'center', fontSize: 24, fontWeight: 900 },
  alsoName: { whiteSpace: 'nowrap' },
  words: { display: 'flex', flexWrap: 'wrap', gap: 8, justifyContent: 'center', marginTop: 6 },
  word: {
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 999,
    padding: '4px 12px',
    fontWeight: 900,
  },
};
