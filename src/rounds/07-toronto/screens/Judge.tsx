// The judge's phone during a turn (the next person up): the word, big
// GOT IT and PASS buttons, and Undo for the last mistake.
import type { TorontoContent } from '../content';
import type { Word } from '../logic/words';
import { FitText, MarkButton, Timer } from './parts';

export function Judge({ c, word, leftMs, guesserName, judgeName, landscape, canUndo, onMark, note }: {
  c: TorontoContent; word: Word | null; leftMs: number; guesserName: string; judgeName: string | null; landscape: boolean;
  canUndo: boolean; onMark: (k: 'got' | 'pass' | 'undo') => void; note: string | null;
}) {
  const t = c.text;
  const buttons = (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, flex: landscape ? '0 0 42%' : 'none', maxWidth: landscape ? 440 : undefined }}>
      <div style={{ display: 'flex', flexDirection: landscape ? 'column' : 'row', gap: 10, flex: landscape ? 1 : 'none', minHeight: landscape ? 0 : 120 }}>
        <MarkButton kind="g" c={c} onPress={() => onMark('got')} style={landscape ? { minHeight: 56 } : undefined} />
        <MarkButton kind="p" c={c} onPress={() => onMark('pass')} style={landscape ? { minHeight: 56 } : undefined} />
      </div>
      <button className="secondary" onClick={() => onMark('undo')} disabled={!canUndo} style={{ fontSize: 18, alignSelf: 'flex-start' }}>{t.undo}</button>
    </div>
  );
  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>
      <div className="tr-top" style={landscape ? { padding: '6px 10px' } : undefined}>
        <span>
          🙆 {t.guesser} {guesserName}
          {judgeName && <span style={{ display: 'block', fontSize: 16, fontWeight: 700 }}>⚖️ {t.judge} {judgeName} ({t.you})</span>}
        </span>
        <Timer leftMs={leftMs} warnSeconds={c.warnSeconds} />
      </div>
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: landscape ? 'row' : 'column', gap: 10, padding: '0 10px 10px' }}>
        <div style={{ flex: 1, minHeight: 0, minWidth: 0, overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
          <div className="tr-word" style={{ padding: 4, minWidth: 0 }}><FitText text={word ? word.text : t.outOfWords} maxPx={120} /></div>
          {note && <div style={{ textAlign: 'center', fontSize: 16, opacity: 0.85 }}>{note}</div>}
        </div>
        {buttons}
      </div>
    </div>
  );
}
