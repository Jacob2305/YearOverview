// After the last turn (every phone): the last turn's words, the team's
// points and the closing card.
import type { TorontoContent } from '../content';
import type { Card } from '../logic/cards';
import type { Word } from '../logic/words';
import { Recap } from './parts';

export function End({ c, words, lastCards, lastName, points, avg }: {
  c: TorontoContent; words: readonly Word[]; lastCards: readonly Card[] | null; lastName: string; points: number; avg: number;
}) {
  const t = c.text;
  return (
    <div className="tr-page" style={{ gap: 12, paddingTop: 12, textAlign: 'center' }}>
      <div className="tr-big">{t.endTitle}</div>
      <div style={{ fontSize: 22 }}>{t.endTeam}: <strong>{points}</strong> · {avg} {t.endAvg}</div>
      {lastCards && lastCards.length > 0 && <div style={{ textAlign: 'left' }}><Recap c={c} cards={lastCards} words={words} title={`${t.recapTitle} (${lastName})`} /></div>}
      <div className="tr-card pop" style={{ background: '#f6e7c1', color: '#3b2a20', borderColor: '#3b2a20' }}>
        <div aria-hidden style={{ fontSize: 34 }}>✝️</div>
        <div style={{ fontSize: 22, fontWeight: 900 }}>“{t.endCard}”</div>
        <div style={{ fontSize: 18 }}>{t.endRef}</div>
      </div>
    </div>
  );
}
