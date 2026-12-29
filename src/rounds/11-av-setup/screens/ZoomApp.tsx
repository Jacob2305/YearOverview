// The Zoom desktop app: a "Sign in" window nobody can get past. It is a
// dead end on purpose: the team must join through Chrome's bookmarks.
// Private to this phone. Tapping a box opens the big typing box (TypeBox)
// on the phone; the boxes here only copy what is typed (the password as dots).
// Nothing typed is saved, synced or sent; Sign In always fails and wipes it.
import type { ReactNode } from 'react';
import { ZoomMark } from './icons';
import { WinWindow, type Field, type Ui } from './parts';
import { signIn } from './TypeBox';

export const zoomAppCss = `
.z-app { flex: 1; min-height: 0; display: flex; flex-direction: column; align-items: center; padding: 26px 70px 0; background: #fff; color: #232333; }
.z-word { font-size: 34px; font-weight: 800; color: #0b5cff; letter-spacing: -1px; margin-top: 6px; }
.z-h { align-self: stretch; margin: 10px 0 6px; font-size: 22px; font-weight: 700; }
.z-label { align-self: stretch; margin-top: 10px; font-size: 13px; font-weight: 600; color: #555; }
.z-box { align-self: stretch; height: 42px; margin-top: 4px; padding: 0 12px !important; border: 1px solid #c7c9d1 !important; border-radius: 8px !important; font-size: 15px; color: #232333; }
.z-box.on { border: 2px solid #0b5cff !important; }
.z-box .ph { color: #9a9ca5; }
.z-caret { display: inline-block; width: 1.5px; height: 18px; margin-left: 1px; background: #0b5cff; animation: z-blink 1s steps(1) infinite; }
@keyframes z-blink { 50% { opacity: 0; } }
.z-err { align-self: stretch; margin-top: 10px; padding: 8px 12px; border-radius: 8px; background: #fdecec; color: #b42318; font-size: 13px; }
.z-btn { align-self: stretch; height: 44px; justify-content: center; margin-top: 14px !important; border-radius: 10px !important; background: #0b5cff !important; color: #fff; font-size: 16px; font-weight: 700 !important; }
.z-btn.ghost { background: #f1f2f5 !important; color: #232333; margin-top: 10px !important; }
.z-link { color: #0b5cff; font-size: 13px; height: 26px; }
.z-or { margin-top: 14px; font-size: 12px; color: #888; }
.z-others { display: flex; gap: 10px; margin-top: 8px; }
.z-others button { height: 36px; padding: 0 14px !important; border: 1px solid #d5d7de !important; border-radius: 8px !important; font-size: 13px; }
`;

export function ZoomSignIn({ ui }: { ui: Ui }) {
  const { c, typed } = ui;
  const z = c.zoomApp;
  const close = () => { ui.edit(null); ui.setTyped({ email: '', pass: '', signInError: false }); ui.setZoomApp(false); };
  const box = (field: Field, shown: string, placeholder: string): ReactNode => (
    <button className={`z-box${ui.editing === field ? ' on' : ''}`} onClick={() => ui.edit(field)}>
      {/* data-private: never sent to spectators' phones */}
      {shown ? <span data-private>{shown}</span> : ui.editing !== field && <span className="ph">{placeholder}</span>}
      {ui.editing === field && <span className="z-caret" />}
    </button>
  );
  return (
    <WinWindow sheet title={z.window} icon={<ZoomMark size={16} />} onClose={close} onMax={() => {}} closeLabel={c.text.close}
      style={{ left: 380, top: 30, width: 520, height: 620, zIndex: 9 }}>
      <div className="z-app">
        <ZoomMark size={52} />
        <div className="z-word">{c.appName.toLowerCase()}</div>
        <div className="z-h">{z.heading}</div>
        <div className="z-label">{z.emailLabel}</div>
        {box('email', typed.email, z.emailPlaceholder)}
        <div className="z-label">{z.passLabel}</div>
        {box('pass', '•'.repeat(typed.pass.length), z.passPlaceholder)}
        <div style={{ alignSelf: 'stretch', display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, fontSize: 13, color: '#555' }}>
          <span>☐ {z.keep}</span>
          <button className="z-link" onClick={() => ui.toast(z.forgotNope)}>{z.forgot}</button>
        </div>
        {typed.signInError && <div className="z-err" role="alert"><b>{z.error}</b><br />{z.errorTip}</div>}
        <button className="z-btn" onClick={() => signIn(ui)}>{z.signIn}</button>
        <button className="z-btn ghost" onClick={() => ui.toast(z.joinNope)}>{z.joinMeeting}</button>
        <div className="z-or">{z.or}</div>
        <div className="z-others">
          {z.others.map((o) => <button key={o} onClick={() => ui.toast(z.othersNope)}>{o}</button>)}
        </div>
      </div>
    </WinWindow>
  );
}
