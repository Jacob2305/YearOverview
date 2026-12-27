// Section 1 screens: type the conference theme, then the answer + the meme.
import { useRef, useState, type FormEvent } from 'react';
import type { YwcContent } from './content';
import { isThemeAnswer } from './logic/theme';
import type { ThemeHelp } from './logic/round';

interface QuestionProps {
  c: YwcContent;
  elapsedMs: number; // play time so far (the hint and Show answer appear after a while)
  disabled: boolean;
  onSolved: (help: ThemeHelp) => void;
}

export function ThemeQuestion({ c, elapsedMs, disabled, onSolved }: QuestionProps) {
  const t = c.theme;
  const [draft, setDraft] = useState('');
  const [message, setMessage] = useState('');
  const [wrong, setWrong] = useState(0);
  const [hintOpen, setHintOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (disabled) return;
    if (!draft.trim()) { setMessage(c.text.empty); return; }
    if (isThemeAnswer(draft, t.accepted, t.maxTypos)) { onSolved(hintOpen ? 1 : 0); return; }
    setWrong((n) => n + 1);
    setMessage(c.text.wrong);
    inputRef.current?.focus({ preventScroll: true }); // keep the keyboard open
  };

  const canHint = elapsedMs >= t.hintAfterMs || wrong >= t.hintAfterWrong;
  const canShow = elapsedMs >= t.showAnswerAfterMs;
  return (
    <div className="ywc-scroll">
      <div className="ywc-small">{c.text.section1}</div>
      <div style={{ fontSize: 44, textAlign: 'center' }} aria-hidden>❄️⛪❄️</div>
      <h2 style={{ margin: 0 }}>{t.question}</h2>
      <form onSubmit={submit} style={{ display: 'flex', gap: 6 }}>
        <input ref={inputRef} value={draft} maxLength={80} onChange={(e) => setDraft(e.target.value)}
          placeholder={c.text.placeholder} aria-label={t.question}
          autoCapitalize="off" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
          style={{ flex: 1, minWidth: 0, width: 0 }} />
        <button type="submit" disabled={disabled} style={{ flex: 'none' }}>{c.text.submit}</button>
      </form>
      {message && <div key={wrong} role="alert" className="ywc-card pop" style={{ borderColor: '#ff8a8a', fontWeight: 900 }}>✗ {message}</div>}
      {hintOpen && <div className="ywc-card" style={{ borderColor: '#ffd76a' }}>{t.hint}</div>}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {canHint && !hintOpen && <button className="secondary" onClick={() => setHintOpen(true)}>{c.text.hintButton}</button>}
        {canShow && <button className="secondary" disabled={disabled} onClick={() => onSolved(2)}>{c.text.showAnswerButton}</button>}
      </div>
    </div>
  );
}

/** The answer, with a spot for the owner's bowling meme. */
export function ThemeReveal({ c, help, onContinue }: { c: YwcContent; help: ThemeHelp; onContinue: () => void }) {
  const [broken, setBroken] = useState(!c.theme.memePhoto);
  return (
    <div className="ywc-scroll" style={{ textAlign: 'center' }}>
      <h2 className="pop" style={{ margin: 0 }}>{help === 2 ? c.text.shownTitle : c.text.correct}</h2>
      <div className="ywc-card" style={{ fontSize: 26, fontWeight: 900, lineHeight: 1.2 }}>“{c.theme.tagline}”</div>
      {broken ? (
        // Placeholder until the owner adds the meme photo.
        <div className="ywc-card" style={{ display: 'grid', gap: 6, padding: 14, background: '#fff8e0', color: '#3d2a00' }}>
          <div style={{ fontSize: 48 }} aria-hidden>🎳</div>
          <div style={{ fontSize: 22, fontWeight: 900 }}>{c.theme.memeText}</div>
          <div style={{ fontSize: 16, opacity: 0.75 }}>{c.text.memeTodo}</div>
        </div>
      ) : (
        <img src={c.theme.memePhoto} alt={c.theme.memeText} onError={() => setBroken(true)}
          style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 14, border: '3px solid var(--ink)', background: '#fff' }} />
      )}
      <button onClick={onContinue} style={{ minHeight: 56, fontSize: 20 }}>{c.text.continue}</button>
    </div>
  );
}
