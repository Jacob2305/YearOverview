// Babies side stop: "Who are the babies that joined us this year?"
// Two boxes side by side (left Cedar, right Elliot), each with a photo, its own
// text box and Check button. The team shares the answers: any phone can answer
// either box, and once a box is right it is right for everyone (shared value
// b-<baby>), so every phone sees the photo switch at once. When both are named,
// each player taps "Clear stage"; the round ends when every online teammate has
// (shared value c-<player>), or at the time cap with the partial score.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { BabiesContent, Baby } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { clearKey, judge, progressNote, resultFor, scoreFor, solvedKey, teamStatus, type Solved, type Verdict } from './logic';
import { css, keepAboveKeyboard, Photo, WaitingCard } from './parts';

export function Game({ content: c, timeLeftMs, onProgress, onFinish, net: givenNet }: RoundProps<BabiesContent>) {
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

  // ---- the team's shared answers + clear flags ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);
  // What this phone just wrote (shown before the network echoes it back).
  const [local, setLocal] = useState<Record<string, unknown>>({});
  const all = { ...local, ...shared };
  const status = teamStatus(all, net.teammates, c.babies);
  const iCleared = !!all[clearKey(me.id)];
  const timeUp = timeLeftMs <= 0;

  const markSolved = (baby: Baby) => {
    const key = solvedKey(baby.id);
    const value: Solved = { by: me.name };
    setLocal((l) => ({ ...l, [key]: l[key] ?? value }));
    net.setOnce(key, value).catch(() => {});
  };
  // The leader's skip: show the names that are left (no points for those).
  useSkipSection(loaded && !timeUp && !status.allSolved, () => {
    for (const x of c.babies) if (!status.solved[x.id]) net.setOnce(solvedKey(x.id), { by: '', shown: true }).catch(() => {});
  });
  const clearStage = () => {
    const key = clearKey(me.id);
    setLocal((l) => ({ ...l, [key]: true }));
    net.setOnce(key, true).catch(() => {});
  };

  // ---- progress (reporter only, on change) and the end (every phone, once; the core uses the reporter's) ----
  const isReporter = givenNet ? net.isReporter : true;
  const note = progressNote(status, c.babies.length, c);
  const lastNote = useRef('');
  useEffect(() => {
    if (!isReporter || !loaded || note === lastNote.current) return;
    lastNote.current = note;
    onProgress?.(scoreFor(status.solvedCount, c.pointsPerBaby), note);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || (status.allSolved && status.allCleared))) finish(resultFor(status, c));
  });

  let bottom = null;
  if (timeUp) {
    bottom = <div className="bb-card bb-timeup">{c.text.timeUp}</div>;
  } else if (status.allSolved && !iCleared) {
    bottom = (
      <>
        <div className="bb-card bb-win bb-pop" role="status">{c.text.welcome}</div>
        <button className="bb-go bb-pop" onClick={clearStage}>{c.text.clear}</button>
      </>
    );
  } else if (status.allSolved && iCleared) {
    bottom = <WaitingCard title={c.text.cleared} waiting={c.text.waiting} online={status.online} doneIds={status.clearedIds} />;
  }

  return (
    <div className="bb-root">
      <style>{css}</style>
      <div className="bb-col">
        <div className="bb-tag">👶 {c.title}</div>
        <h2 className="bb-q">{c.question}</h2>
        <div className="bb-pair">
          {c.babies.map((b) => (
            <BabyBox key={b.id} c={c} baby={b} solved={status.solved[b.id]} disabled={timeUp || !loaded} onRight={() => markSolved(b)} />
          ))}
        </div>
        {bottom}
      </div>
    </div>
  );
}

/** One baby: photo, then either the text box + Check (+ 💡 Hint), or the name with ✓. */
function BabyBox({ c, baby, solved, disabled, onRight }: {
  c: BabiesContent; baby: Baby; solved?: Solved; disabled: boolean; onRight: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [tries, setTries] = useState(0); // replays the shake on every wrong guess
  const [showHint, setShowHint] = useState(false); // per phone, free

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (disabled || solved) return;
    const v = judge(draft, baby.id, c);
    setVerdict(v);
    setTries((n) => n + 1);
    if (v === 'right') onRight();
  };
  const message = verdict === 'wrong' ? c.text.wrong : verdict === 'empty' ? c.text.empty : verdict === 'otherBox' ? c.text.otherBox : '';

  return (
    <div className={`bb-card bb-box${solved ? ' done' : ''}`}>
      {solved ? (
        <div className="bb-pop" style={{ position: 'relative' }}>
          <Photo src={baby.photoAfter} alt={baby.name} />
          <span aria-hidden className="bb-badge">✓</span>
        </div>
      ) : (
        <Photo src={baby.photoBefore} alt="A baby who joined us this year" />
      )}
      {solved ? (
        <div>
          <div className="bb-name">✓ {baby.name}</div>
          {solved.by && <div className="bb-by">{c.text.namedBy} {solved.by}</div>}
        </div>
      ) : (
        <form onSubmit={check} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <input className="bb-input" value={draft} maxLength={30} disabled={disabled} placeholder={c.text.placeholder}
            onChange={(e) => { setDraft(e.target.value); setVerdict(null); }} onFocus={keepAboveKeyboard}
            aria-label={c.question} autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done" />
          <button className="bb-check" type="submit" disabled={disabled}>{c.text.check}</button>
          {message && <div key={tries} role="alert" className="bb-msg">❌ {message}</div>}
          {baby.hint && (showHint
            ? <div role="status" className="bb-hint">💡 {baby.hint}</div>
            : <button type="button" className="secondary bb-hint-btn" disabled={disabled} onClick={() => setShowHint(true)}>{c.text.hint}</button>)}
        </form>
      )}
    </div>
  );
}
