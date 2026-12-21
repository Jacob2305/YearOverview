// Draws the clue for one puzzle (read-only). Used by the Game and the TeammateView.
import type { CSSProperties } from 'react';
import type { EscapeRoomContent } from './content';
import type { Puzzle } from './puzzles';

export function PuzzleView({ content, puzzle }: { content: EscapeRoomContent; puzzle: Puzzle }) {
  switch (puzzle.kind) {
    case 'count':
      return (
        <div
          style={{
            ...s.room,
            gridTemplateColumns: `repeat(${content.count.cols}, 1fr)`,
          }}
          aria-label="Messy room"
        >
          {puzzle.cells.map((e, i) => (
            <div key={i} style={s.cell}>
              {e ?? ''}
            </div>
          ))}
        </div>
      );

    case 'sequence':
      return (
        <div style={s.seqRow}>
          {puzzle.numbers.map((n, i) => (
            <div key={i} style={s.seqBox}>
              {n}
            </div>
          ))}
          <div style={{ ...s.seqBox, background: 'var(--sun)' }}>?</div>
        </div>
      );

    case 'cipher':
      return (
        <div style={s.note}>
          <div style={s.noteLine}>
            {puzzle.a} = {puzzle.aVal}
          </div>
          <div style={s.noteLine}>
            {puzzle.b} = {puzzle.bVal}
          </div>
          <div style={{ ...s.noteLine, fontSize: 28, marginTop: 6 }}>{puzzle.sum} = ?</div>
        </div>
      );

    case 'stain':
      return (
        <div>
          <div style={s.label}>📝 {content.stain.noteLabel}</div>
          <div style={{ ...s.note, transform: 'rotate(-1.5deg)', marginBottom: 12 }}>
            <div style={{ fontStyle: 'italic' }}>“{puzzle.noteText}”</div>
            <div style={{ fontSize: 24, fontWeight: 900, marginTop: 4 }}>
              {puzzle.before}
              <span style={s.stain} aria-label="coffee stain">
                ☕
              </span>
              {puzzle.after}
            </div>
          </div>
          <div style={s.label}>🧱 {content.stain.wallLabel}</div>
          <div style={s.wall}>
            {puzzle.wall.map((v, i) => (
              <div key={i} style={s.verseCard}>
                <div>{v.text}</div>
                <div style={{ fontWeight: 900, marginTop: 2 }}>— {v.reveal}</div>
              </div>
            ))}
          </div>
        </div>
      );
  }
}

const s: Record<string, CSSProperties> = {
  room: {
    display: 'grid',
    gap: 2,
    padding: 6,
    background: '#f3e3c8',
    border: '3px solid var(--ink)',
    borderRadius: 14,
  },
  cell: {
    height: 40,
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 26,
    lineHeight: 1,
  },
  seqRow: { display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' },
  seqBox: {
    minWidth: 54,
    height: 54,
    padding: '0 6px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 24,
    fontWeight: 900,
    background: 'var(--card)',
    border: '3px solid var(--ink)',
    borderRadius: 12,
  },
  note: {
    background: '#fff3a8',
    border: '3px solid var(--ink)',
    borderRadius: 6,
    padding: '10px 14px',
    boxShadow: '0 4px 0 var(--ink)',
    textAlign: 'center',
    fontSize: 18,
  },
  noteLine: { fontSize: 24, fontWeight: 900 },
  stain: {
    display: 'inline-block',
    width: 34,
    height: 34,
    lineHeight: '34px',
    margin: '0 2px',
    borderRadius: '50%',
    background: '#8b5a2b',
    border: '2px solid var(--ink)',
    fontSize: 18,
    verticalAlign: 'middle',
  },
  label: { fontSize: 16, fontWeight: 800, color: 'var(--muted)', marginBottom: 4 },
  wall: { display: 'flex', flexDirection: 'column', gap: 6 },
  verseCard: {
    background: 'var(--card)',
    border: '2px solid var(--ink)',
    borderRadius: 10,
    padding: '6px 10px',
    fontSize: 16,
  },
};
