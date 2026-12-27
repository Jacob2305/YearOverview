// The big typing box: shown on the PHONE (above the laptop picture, not
// inside it) while you type in Chrome's address bar or the Zoom sign-in.
// The laptop is drawn small, and phones zoom in on small text boxes, so the
// real text box is here at a normal size; the laptop copies what you type.
// What is typed stays in this phone's memory only: never synced, saved or sent.
import type { FormEvent } from 'react';
import type { Field, Ui } from './parts';

export const typeCss = `
.av-type { position: absolute; left: 6px; right: 6px; top: 54px; z-index: 50; padding: 10px; background: #202124; color: #e8eaed; border: 2px solid #8ab4f8; border-radius: 12px; box-shadow: 0 8px 24px rgba(0,0,0,0.6); animation: av-up 0.15s ease-out; }
.av-type label { display: block; margin-bottom: 6px; font-size: 16px; font-weight: 700; }
.av-type input { display: block; width: 100%; box-sizing: border-box; height: 48px; padding: 0 12px; font-size: 18px; border: 1px solid #5f6368; border-radius: 8px; background: #fff; color: #202124; user-select: text; -webkit-user-select: text; }
.av-type .row { display: flex; gap: 8px; margin-top: 8px; }
.av-type .row button { flex: 1; min-height: 48px; font-size: 18px; }
`;

export function TypeBox({ ui, field }: { ui: Ui; field: Field }) {
  const { c, typed } = ui;
  const t = c.typing;
  const value = field === 'url' ? typed.url : field === 'email' ? typed.email : typed.pass;
  const set = (v: string) => ui.setTyped(field === 'url' ? { url: v } : field === 'email' ? { email: v } : { pass: v });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (field === 'url') {
      // Every address "can't be reached". Nothing else happens.
      ui.edit(null);
      if (value.trim()) ui.setTyped({ failed: value.trim() });
    } else if (field === 'email') {
      ui.edit('pass');
    } else {
      signIn(ui);
    }
  };

  return (
    <form className="av-type" onSubmit={submit}>
      <label htmlFor="av-type-input">{t[field]}</label>
      <input
        id="av-type-input" key={field} autoFocus
        type={field === 'pass' ? 'password' : field === 'email' ? 'email' : 'text'}
        inputMode={field === 'url' ? 'url' : field === 'email' ? 'email' : undefined}
        enterKeyHint={field === 'url' ? 'go' : field === 'email' ? 'next' : 'done'}
        autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck={false}
        placeholder={field === 'url' ? t.urlPlaceholder : undefined}
        value={value} onChange={(e) => set(e.target.value)}
      />
      <div className="row">
        <button type="button" className="secondary" onClick={() => ui.edit(null)}>{t.cancel}</button>
        <button type="submit">{field === 'url' ? t.go : field === 'email' ? t.next : t.signIn}</button>
      </div>
    </form>
  );
}

/** The pretend Zoom sign-in: it always fails, and wipes what was typed. */
export function signIn(ui: Ui) {
  ui.edit(null);
  ui.setTyped({ email: '', pass: '', signInError: true });
}
