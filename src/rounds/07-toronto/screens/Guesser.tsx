// The guesser's phone during a turn: it sits on their forehead facing the
// team, so the word is huge. With no judge on the team, the two halves of
// the screen are big GOT IT / PASS buttons the team can tap.
import type { TorontoContent } from '../content';
import type { Word } from '../logic/words';
import { FitText, GOT, PASS, Timer } from './parts';

export function Guesser({ c, word, leftMs, rotation, landscape, halves, tiltOn, canUndo, onMark }: {
  c: TorontoContent; word: Word | null; leftMs: number; rotation: 0 | 90 | -90; landscape: boolean;
  halves: boolean; tiltOn: boolean; canUndo: boolean; onMark: (k: 'got' | 'pass' | 'undo') => void;
}) {
  const t = c.text;
  const sideways = rotation !== 0;
  // Rotated content swaps width and height (phone sideways with rotation lock on).
  const turned = sideways
    ? { position: 'absolute' as const, top: '50%', left: '50%', width: '100cqh', height: '100cqw', transform: `translate(-50%, -50%) rotate(${rotation}deg)` }
    : { position: 'absolute' as const, inset: 0 };
  return (
    <div style={{ position: 'relative', flex: 1, minHeight: 0, containerType: 'size' }}>
      {halves && (
        <div className="tr-halves" style={{ flexDirection: landscape ? 'row' : 'column' }}>
          <button className="tr-half" style={{ background: `${GOT}55`, color: '#fff', alignItems: landscape ? 'flex-end' : 'flex-start', borderRight: landscape ? '3px dashed #fff' : undefined, borderBottom: landscape ? undefined : '3px dashed #fff' }} onClick={() => onMark('got')}>
            {t.gotSymbol} {t.gotIt}
          </button>
          <button className="tr-half" style={{ background: `${PASS}55`, color: '#fff' }} onClick={() => onMark('pass')}>
            {t.passSymbol} {t.pass}
          </button>
        </div>
      )}
      <div style={{ ...turned, zIndex: 11, pointerEvents: 'none', display: 'flex', flexDirection: 'column' }}>
        <div className="tr-top" style={{ justifyContent: 'center' }}><Timer leftMs={leftMs} warnSeconds={c.warnSeconds} /></div>
        <div className="tr-word" style={{ padding: !halves ? 8 : landscape ? '8px 8px 48px' : '48px 8px' }}>
          <FitText text={word ? word.text : t.outOfWords} maxLines={2} />
        </div>
        {!tiltOn && !halves && <div style={{ textAlign: 'center', fontSize: 16, opacity: 0.8, paddingBottom: 6 }}>{t.tiltNoteTeam}</div>}
      </div>
      {halves && canUndo && (
        <button className="secondary" onClick={() => onMark('undo')} style={{ position: 'absolute', zIndex: 12, right: 6, top: 6, fontSize: 16, padding: '4px 10px' }}>{t.undo}</button>
      )}
    </div>
  );
}
