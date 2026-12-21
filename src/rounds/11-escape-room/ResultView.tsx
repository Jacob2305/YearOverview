// Host results screen: shows the code and how each digit was found.
// The contract only passes `content`; if the lead later passes `seed` too it is used,
// otherwise we fall back to the last seed this device played.
import type { EscapeRoomContent } from './content';
import { explain, getLastSeed, makePuzzles, puzzleText } from './puzzles';

export function ResultView({ content, seed }: { content: EscapeRoomContent; seed?: string }) {
  const useSeed = seed ?? getLastSeed();
  if (!useSeed) return <div style={{ textAlign: 'center' }}>{content.resultNoSeed}</div>;
  const puzzles = makePuzzles(content, useSeed);
  return (
    <div style={{ textAlign: 'center' }}>
      <div style={{ fontWeight: 800 }}>{content.resultTitle}</div>
      <div style={{ fontSize: 40, fontWeight: 900, letterSpacing: 10, margin: '4px 0 10px' }}>
        🔓 {puzzles.map((p) => p.answer).join('')}
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, textAlign: 'left' }}>
        {puzzles.map((p, i) => {
          const t = puzzleText(content, p);
          return (
            <div key={i} style={{ fontSize: 16 }}>
              <b>
                {t.icon} {i + 1}. {t.title} → {p.answer}
              </b>
              <div style={{ color: 'var(--muted)' }}>{explain(p)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
