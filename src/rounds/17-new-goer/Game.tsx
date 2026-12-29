// New Goer (side stop): every player on their own phone, at their own pace. No points.
// Screen 1: "Who left CBM this year?" (Phillip). After a few wrong tries, "Tell me!".
// Screen 2: "Do you miss him?" Yes / No.
// Then the photo with a line for Yes or No, and a big Done button.
//
// Each player saves their progress under `p-<id>` in the team's shared values
// (logic.ts), so a reload resumes. The round ends when every online teammate
// tapped Done, or when the host ends it (time up).
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { NewGoerContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import {
  doneCount, everyoneDone, finalResult, judge, newerRecord, readRecord, recordKey, stageOf, teamRows,
  withAnswer, withDone, withMiss, withWrong, type Miss, type PlayerRecord, type Verdict,
} from './logic';
import { css, keepAboveKeyboard, Photo, WaitingLine } from './parts';

const SKIP_KEY = 'skip-question';

export function Game({ content: c, timeLeftMs, onProgress, onFinish, net: givenNet }: RoundProps<NewGoerContent>) {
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

  // ---- the team's saved records (mine included) ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);
  const [localRec, setLocalRec] = useState<PlayerRecord | null>(null);
  const myKey = recordKey(me.id);
  const myRec = newerRecord(readRecord(shared[myKey]), localRec);
  const rows = teamRows(myRec ? { ...shared, [myKey]: myRec } : shared, net.teammates);
  const stage = stageOf(myRec);
  const timeUp = timeLeftMs <= 0;
  const allDone = loaded && everyoneDone(rows);

  /** Save a change to my record (shown at once, then written to the team). */
  const save = (change: (cur: PlayerRecord | null) => PlayerRecord | undefined) => {
    const next = change(myRec);
    if (!next) return;
    setLocalRec(next);
    net.updateShared<PlayerRecord>(myKey, change).catch(() => {});
  };

  // ---- "✅ Phillip!" for a moment after the answer (this phone only, not after a reload) ----
  const [celebrate, setCelebrate] = useState<'right' | 'told' | null>(null);
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => setCelebrate(null), c.rightMs);
    return () => clearTimeout(t);
  }, [celebrate, c.rightMs]);

  const onRight = () => { save((cur) => withAnswer(cur, me.name, false)); setCelebrate('right'); };
  const onWrong = () => save((cur) => withWrong(cur, me.name));
  const tellMe = () => { save((cur) => withAnswer(cur, me.name, true)); setCelebrate('told'); };
  const pick = (m: Miss) => save((cur) => withMiss(cur, me.name, m));
  const tapDone = () => save((cur) => withDone(cur, me.name));

  // The leader's skip of the question: a team flag; every phone still on it is told the answer.
  useSkipSection(!timeUp && rows.some((r) => r.connected && r.stage === 'question'), () => { net.setOnce(SKIP_KEY, true).catch(() => {}); });
  useEffect(() => { if (loaded && shared[SKIP_KEY] && stage === 'question') tellMe(); });

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once; the core uses the reporter's) ----
  const isReporter = givenNet ? net.isReporter : true;
  const done = doneCount(rows);
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !loaded) return;
    const key = `${done}|${rows.length}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    onProgress?.(rows.length ? Math.round((done / rows.length) * 100) : 0, `${done}/${rows.length} done`);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || allDone)) finish(finalResult(rows, c));
  });

  // ---- screens ----
  let body;
  if (!loaded) {
    body = <div style={{ margin: 'auto', fontSize: 20, fontWeight: 900 }}>…</div>;
  } else if (celebrate && stage !== 'question') {
    body = (
      <div className="ng-card ng-right ng-pop" role="status">
        {celebrate === 'right' ? `✅ ${c.answer}!` : `${c.text.toldPrefix} ${c.answer}!`}
      </div>
    );
  } else if (stage === 'question') {
    body = (
      <div className="ng-card ng-stack">
        <div style={{ fontSize: 52, lineHeight: 1, textAlign: 'center' }} aria-hidden>🧳✈️🏛️</div>
        <h2 className="ng-q">{c.question}</h2>
        {timeUp
          ? <div className="ng-timeup">{c.text.timeUp}</div>
          : <AnswerBox c={c} wrongSoFar={myRec?.w ?? 0} onRight={onRight} onWrong={onWrong} onTellMe={tellMe} />}
      </div>
    );
  } else if (stage === 'miss') {
    body = (
      <div className="ng-card ng-stack ng-pop">
        <h2 className="ng-q">{c.missQuestion}</h2>
        {timeUp ? <div className="ng-timeup">{c.text.timeUp}</div> : (
          <div className="ng-choices">
            <button className="ng-choice" onClick={() => pick('yes')}>{c.yes}</button>
            <button className="ng-choice" onClick={() => pick('no')}>{c.no}</button>
          </div>
        )}
      </div>
    );
  } else {
    // reveal / done: the photo and the line stay on screen while the team finishes.
    // The photo is as wide as the column, but never so tall that the text and button drop off a phone screen
    // (100cqh = the round's height; about 230px is kept for the text + button).
    const photoWidth = `min(100%, max(160px, calc((100cqh - 230px) * ${c.photoAspect})))`;
    body = (
      <>
        <div className="ng-photo" style={{ width: photoWidth }}>
          <Photo src={c.photo} alt={c.photoAlt} aspect={c.photoAspect} soon={c.text.photoSoon} />
        </div>
        <div className="ng-says ng-pop" role="status">{myRec?.m === 'yes' ? c.yesText : c.noText}</div>
        {stage === 'reveal' && !timeUp && <button className="ng-go" onClick={tapDone}>{c.text.done}</button>}
        {stage === 'done' && <WaitingLine waiting={c.text.waiting} rows={rows} />}
        {timeUp && stage !== 'done' && <div className="ng-card ng-timeup">{c.text.timeUp}</div>}
      </>
    );
  }

  const centered = !loaded || stage === 'question' || stage === 'miss' || !!celebrate;
  return (
    <div className="ng-root">
      <style>{css}</style>
      <div className={centered ? 'ng-col center' : 'ng-col'}>
        <div className="ng-tag">{c.title}</div>
        {body}
      </div>
    </div>
  );
}

/** The text box + Check button, and "Tell me!" after a few wrong tries. */
function AnswerBox({ c, wrongSoFar, onRight, onWrong, onTellMe }: {
  c: NewGoerContent; wrongSoFar: number; onRight: () => void; onWrong: () => void; onTellMe: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [tries, setTries] = useState(0); // replays the shake on every wrong guess
  const inputRef = useRef<HTMLInputElement>(null);

  const check = (e: FormEvent) => {
    e.preventDefault();
    const v = judge(draft, c);
    setVerdict(v);
    setTries((n) => n + 1);
    if (v === 'right') onRight();
    if (v === 'wrong') { onWrong(); setDraft(''); inputRef.current?.focus({ preventScroll: true }); }
  };
  const message = verdict === 'wrong' ? c.text.wrong : verdict === 'empty' ? c.text.empty : '';

  return (
    <form onSubmit={check} className="ng-stack">
      <input ref={inputRef} className="ng-input" value={draft} maxLength={30} placeholder={c.text.placeholder}
        onChange={(e) => { setDraft(e.target.value); setVerdict(null); }} onFocus={keepAboveKeyboard}
        aria-label={c.question} autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done" />
      <button className="ng-check" type="submit">{c.text.check}</button>
      {message && <div key={tries} role="alert" className="ng-msg">❌ {message}</div>}
      {wrongSoFar >= c.tellMeAfter && (
        <button type="button" className="secondary ng-check" onClick={onTellMe}>💡 {c.text.tellMe}</button>
      )}
    </form>
  );
}
