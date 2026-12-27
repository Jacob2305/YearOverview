// Everyone else on the team during a turn: the word, big, so people at the
// back can see it too, and the timer. Shout hints!
import type { TorontoContent } from '../content';
import type { Word } from '../logic/words';
import { FitText, Timer } from './parts';

export function Teammate({ c, word, leftMs, guesserName, judgeName, note }: {
  c: TorontoContent; word: Word | null; leftMs: number; guesserName: string; judgeName: string | null;
  note: string | null;
}) {
  const t = c.text;
  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="tr-top">
        <span style={{ fontSize: 16 }}>🙆 {t.guesser} {guesserName}{judgeName ? ` · ${t.judge} ${judgeName}` : ''}</span>
        <Timer leftMs={leftMs} warnSeconds={c.warnSeconds} />
      </div>
      <div className="tr-word"><FitText text={word ? word.text : t.outOfWords} /></div>
      <div style={{ textAlign: 'center', fontSize: 16, opacity: 0.85, padding: '0 10px 8px' }}>
        {note ?? (judgeName ? t.giveHints : t.noJudge)}
      </div>
    </div>
  );
}
