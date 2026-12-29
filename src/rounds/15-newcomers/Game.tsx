// "5 more newcomers!" side stop. Five cards top to bottom, each with a clue
// (a Bible verse with the name blanked out, or a plain clue), its own text box
// and Check button. The team shares the answers: any phone can answer any card,
// and once a card is right it is right for everyone (shared value n-<card>).
// The two Sarah cards are interchangeable. When all five are named, each player
// taps "Clear stage"; the round ends when every online teammate has (shared
// value c-<player>), or at the time cap with the partial score. No sound.
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { Newcomer, NewcomersContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { blankVerse, clearKey, judge, progressNote, resultFor, scoreFor, solvedKey, teamStatus, type Solved, type Verdict } from './logic';
import { Avatar, css, keepAboveKeyboard, VerseText, WaitingCard } from './parts';

export function Game({ content: c, timeLeftMs, onProgress, onFinish, net: givenNet }: RoundProps<NewcomersContent>) {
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
  const status = teamStatus(all, net.teammates, c.newcomers);
  const iCleared = !!all[clearKey(me.id)];
  const timeUp = timeLeftMs <= 0;

  const markSolved = (card: Newcomer) => {
    const key = solvedKey(card.id);
    const value: Solved = { by: me.name };
    setLocal((l) => ({ ...l, [key]: l[key] ?? value }));
    net.setOnce(key, value).catch(() => {});
  };
  // The leader's skip: show the names that are left (no points for those).
  useSkipSection(loaded && !timeUp && !status.allSolved, () => {
    for (const x of c.newcomers) if (!status.solved[x.id]) net.setOnce(solvedKey(x.id), { by: '', shown: true }).catch(() => {});
  });
  const clearStage = () => {
    const key = clearKey(me.id);
    setLocal((l) => ({ ...l, [key]: true }));
    net.setOnce(key, true).catch(() => {});
  };

  // ---- progress (reporter only, on change) and the end (every phone, once; the core uses the reporter's) ----
  const isReporter = givenNet ? net.isReporter : true;
  const note = progressNote(status, c.newcomers.length, c);
  const lastNote = useRef('');
  useEffect(() => {
    if (!isReporter || !loaded || note === lastNote.current) return;
    lastNote.current = note;
    onProgress?.(scoreFor(status.solvedCount, c.pointsPerNewcomer), note);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || (status.allSolved && status.allCleared))) finish(resultFor(status, c));
  });

  // When the last card is named, scroll up to the welcome + Clear stage button (they go first).
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (status.allSolved) rootRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
  }, [status.allSolved]);

  let bottom = null;
  if (timeUp) {
    bottom = <div className="nc-card nc-timeup">{c.text.timeUp}</div>;
  } else if (status.allSolved && !iCleared) {
    bottom = (
      <>
        <div className="nc-card nc-win nc-pop" role="status">{c.text.welcome}</div>
        <button className="nc-go nc-pop" onClick={clearStage}>{c.text.clear}</button>
      </>
    );
  } else if (status.allSolved && iCleared) {
    bottom = <WaitingCard title={c.text.cleared} waiting={c.text.waiting} online={status.online} doneIds={status.clearedIds} />;
  }

  return (
    <div className="nc-root" ref={rootRef}>
      <style>{css}</style>
      <div className="nc-col">
        <h2 className="nc-q">👋 {c.heading}</h2>
        <div className="nc-count">
          {c.newcomers.map((n, i) => (
            <span key={n.id} aria-hidden className={`nc-dot${status.solved[n.id] ? ' on' : ''}`}>{status.solved[n.id] ? '✓' : i + 1}</span>
          ))}
          <span>{progressNote(status, c.newcomers.length, c)}</span>
        </div>
        {/* When everyone is named, the welcome + Clear stage button go first, so nobody has to scroll for it. */}
        {status.allSolved && bottom}
        {c.newcomers.map((n, i) => (
          <NewcomerCard key={n.id} c={c} person={n} number={i + 1} solved={status.solved[n.id]}
            disabled={timeUp || !loaded} onRight={() => markSolved(n)} />
        ))}
        {!status.allSolved && bottom}
      </div>
    </div>
  );
}

/** One card: clue, then either the text box + Check, or the name with ✓. */
function NewcomerCard({ c, person, number, solved, disabled, onRight }: {
  c: NewcomersContent; person: Newcomer; number: number; solved?: Solved; disabled: boolean; onRight: () => void;
}) {
  const [draft, setDraft] = useState('');
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [tries, setTries] = useState(0); // replays the shake on every wrong guess

  const check = (e: FormEvent) => {
    e.preventDefault();
    if (disabled || solved) return;
    const v = judge(draft, person.id, c);
    setVerdict(v);
    setTries((n) => n + 1);
    if (v === 'right') onRight();
  };
  const message = verdict === 'wrong' ? c.text.wrong : verdict === 'empty' ? c.text.empty : verdict === 'otherCard' ? c.text.otherCard : '';

  return (
    <div className={`nc-card${solved ? ' done nc-pop' : ''}`}>
      <div className="nc-head">
        <Avatar person={person} showPhoto={!!solved} />
        <div style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 2 }}>
          {solved ? (
            <>
              <div className="nc-name">✓ {person.name}</div>
              {solved.by && <div className="nc-by">{c.text.namedBy} {solved.by}</div>}
            </>
          ) : (
            <div style={{ fontSize: 20, fontWeight: 900 }}>{c.text.newcomer} {number}</div>
          )}
          {person.verse && <span className="nc-ref">📖 {person.verse.ref}</span>}
        </div>
      </div>
      {person.verse ? (
        <p className="nc-verse">
          “{solved ? person.verse.text : <VerseText text={blankVerse(person.verse.text, person, c.blank)} blank={c.blank} />}”
        </p>
      ) : (
        <div className="nc-clue">{person.clue}</div>
      )}
      {!solved && (
        <form onSubmit={check} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="nc-row">
            <input className="nc-input" value={draft} maxLength={30} disabled={disabled} placeholder={c.text.placeholder}
              onChange={(e) => { setDraft(e.target.value); setVerdict(null); }} onFocus={keepAboveKeyboard}
              aria-label={`${c.text.newcomer} ${number}`} autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="done" />
            <button className="nc-check" type="submit" disabled={disabled}>{c.text.check}</button>
          </div>
          {message && <div key={tries} role="alert" className="nc-msg">❌ {message}</div>}
        </form>
      )}
    </div>
  );
}
