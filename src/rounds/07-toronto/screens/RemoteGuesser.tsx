// NOT IN PERSON MODE: the guesser's phone during a turn. The word is never
// shown here: teammates see it on their phones, give hints over the call, and
// the judge marks GOT IT / PASS.
import type { TorontoContent } from '../content';
import type { Card } from '../logic/cards';
import { Timer } from './parts';

export function RemoteGuesser({ c, leftMs, judgeName, cards }: {
  c: TorontoContent; leftMs: number; judgeName: string | null; cards: readonly Card[];
}) {
  const t = c.text;
  const got = cards.filter((x) => x.mark === 'g').length;
  const passed = cards.filter((x) => x.mark === 'p').length;
  return (
    <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="tr-top">
        <span style={{ fontSize: 16 }}>{judgeName ? `⚖️ ${t.judge} ${judgeName}` : t.remoteNoJudge}</span>
        <Timer leftMs={leftMs} warnSeconds={c.warnSeconds} />
      </div>
      <div className="tr-page" style={{ justifyContent: 'center', textAlign: 'center', gap: 16 }}>
        <div aria-hidden style={{ fontSize: 80, lineHeight: 1 }}>🤔</div>
        <div className="tr-big">{t.youGuess}</div>
        <div style={{ fontSize: 20 }}>{t.remoteGuess}</div>
        <div style={{ fontSize: 24, fontWeight: 900 }}>{t.gotSymbol} {got} {t.got} · {t.passSymbol} {passed} {t.passed}</div>
      </div>
    </div>
  );
}
