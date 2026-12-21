// Teammates see all four clues on their own phone, so they can help count and read.
// (Only the player holding the main phone can type the digits.)
import type { EscapeRoomContent } from './content';
import { makePuzzles, puzzleText, rememberSeed } from './puzzles';
import { PuzzleView } from './PuzzleView';

export function TeammateView({ content, seed }: { content: EscapeRoomContent; seed: string }) {
  rememberSeed(seed);
  const puzzles = makePuzzles(content, seed);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 14, maxWidth: 480, margin: '0 auto' }}>
      <div style={{ fontWeight: 800, textAlign: 'center' }}>🔒 Help find the 4 digits! Shout them to your player.</div>
      {puzzles.map((p, i) => {
        const t = puzzleText(content, p);
        return (
          <div key={i} className="card" style={{ padding: 10 }}>
            <div style={{ fontWeight: 900, fontSize: 18 }}>
              {t.icon} Digit {i + 1}: {t.title}
            </div>
            <div style={{ fontSize: 16, margin: '4px 0 8px' }}>{t.question}</div>
            <PuzzleView content={content} puzzle={p} />
          </div>
        );
      })}
    </div>
  );
}
