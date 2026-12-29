// Secret Angel side stop (the very last stop): "Who graciously hosted Secret Angel?"
// One answer box + Check, shared by the team: any phone can answer, and once it is
// right it is right for everyone (shared value `named`). Then every phone shows the
// photo with the caption, and pixel sunglasses spin in and land on the face of the
// person leaning on the piano. A few seconds later a big "Complete overview" button
// shows; each player taps it (shared value d-<player>). The round ends when every
// online teammate has, or at the time cap with the partial score.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { SecretAngelContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { doneKey, isFinished, judge, namedKey, progressNote, resultFor, scoreFor, teamStatus, type Named, type Verdict } from './logic';
import { css, GlassesPhoto, keepAboveKeyboard, WaitingCard } from './parts';

type Stage = 'flying' | 'landed' | 'button';

export function Game({ content: c, timeLeftMs, onProgress, onFinish, net: givenNet }: RoundProps<SecretAngelContent>) {
  // Solo (no net): a team of one over an in-memory store, same code path as a real game.
  const net: RoundNet = useMemo(() => givenNet ?? createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }],
  }).netFor('me'), [givenNet]);
  const me = net.me;

  // Re-draw every second: teammates going online/offline.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // ---- the team's shared answer + done flags ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);
  // What this phone just wrote (shown before the network echoes it back).
  const [local, setLocal] = useState<Record<string, unknown>>({});
  const all = { ...local, ...shared };
  const status = teamStatus(all, net.teammates);
  const iDone = !!all[doneKey(me.id)];
  const timeUp = timeLeftMs <= 0;

  const markNamed = () => {
    const value: Named = { by: me.name };
    setLocal((l) => ({ ...l, [namedKey]: l[namedKey] ?? value }));
    net.setOnce(namedKey, value).catch(() => {});
  };
  // The leader's skip: show the answer (no points).
  useSkipSection(loaded && !timeUp && !status.named, () => { net.setOnce(namedKey, { by: '', shown: true }).catch(() => {}); });
  const tapDone = () => {
    const key = doneKey(me.id);
    setLocal((l) => ({ ...l, [key]: true }));
    net.setOnce(key, true).catch(() => {});
  };

  // ---- this phone's reveal: glasses fly in, land, then the button shows ----
  const [stage, setStage] = useState<Stage>('flying');
  const isNamed = !!status.named;
  useEffect(() => {
    if (!isNamed) return;
    const a = setTimeout(() => setStage('landed'), c.flyMs);
    const b = setTimeout(() => setStage('button'), c.flyMs + c.buttonDelayMs);
    return () => { clearTimeout(a); clearTimeout(b); };
  }, [isNamed, c.flyMs, c.buttonDelayMs]);

  // ---- progress (reporter only, on change) and the end (every phone, once; the core uses the reporter's) ----
  const isReporter = givenNet ? net.isReporter : true;
  const note = progressNote(status, c);
  const lastNote = useRef('');
  useEffect(() => {
    if (!isReporter || !loaded || note === lastNote.current) return;
    lastNote.current = note;
    onProgress?.(scoreFor(status, c.points), note);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || isFinished(status))) finish(resultFor(status, c));
  });

  if (!status.named) {
    return (
      <div className="sa-root">
        <style>{css}</style>
        <div className="sa-col center">
          <div className="sa-tag">👼 {c.title}</div>
          <div className="sa-card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ fontSize: 56, lineHeight: 1, textAlign: 'center' }} aria-hidden>👼🎁</div>
            <h2 className="sa-q">{c.question}</h2>
            {timeUp
              ? <div className="sa-timeup">{c.text.timeUp}</div>
              : <AnswerBox c={c} disabled={!loaded} onRight={markNamed} />}
          </div>
        </div>
      </div>
    );
  }

  let bottom = null;
  if (timeUp) {
    bottom = <div className="sa-card sa-timeup">{c.text.timeUp}</div>;
  } else if (stage === 'button' && !iDone) {
    bottom = <button className="sa-go sa-pop" onClick={tapDone}>{c.text.button} →</button>;
  } else if (iDone) {
    bottom = <WaitingCard title={c.text.done} waiting={c.text.waiting} online={status.online} doneIds={status.doneIds} />;
  }

  // The photo is as wide as the column, but never so tall that the caption and button drop off a phone screen
  // (100cqh = the round's height; about 200px is kept for the caption + button).
  const photoWidth = `min(100%, max(220px, calc((100cqh - 200px) * ${c.photoAspect})))`;
  return (
    <div className="sa-root">
      <style>{css}</style>
      <div className="sa-col">
        <div className="sa-photo" style={{ width: photoWidth }}>
          <GlassesPhoto src={c.photo} alt={c.caption} aspect={c.photoAspect} spot={c.glasses} spotNoPhoto={c.glassesNoPhoto}
            showGlasses flying flyMs={c.flyMs} spins={c.spins} />
        </div>
        <div className="sa-pop" role="status">
          <div className="sa-caption">{c.caption}</div>
          {status.named.by && <div className="sa-by">{c.text.namedBy} {status.named.by}</div>}
        </div>
        {bottom}
      </div>
    </div>
  );
}

/** The text box + Check button. */
function AnswerBox({ c, disabled, onRight }: { c: SecretAngelContent; disabled: boolean; onRight: () => void }) {
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [tries, setTries] = useState(0); // replays the shake on every wrong guess

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (disabled) return;
    const v = judge(draft, c);
    setVerdict(v);
    setTries((n) => n + 1);
    if (v === 'right') onRight();
  };
  const message = verdict === 'wrong' ? c.text.wrong : verdict === 'empty' ? c.text.empty : '';

  return (
    <form onSubmit={check} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <input className="sa-input" value={draft} maxLength={30} disabled={disabled} placeholder={c.text.placeholder}
        onChange={(e) => { setDraft(e.target.value); setVerdict(null); }} onFocus={keepAboveKeyboard}
        aria-label={c.question} autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done" />
      <button className="sa-check" type="submit" disabled={disabled}>{c.text.check}</button>
      {message && <div key={tries} role="alert" className="sa-msg">❌ {message}</div>}
    </form>
  );
}
