// Section 2 screens: the short rules + the leader's colour pick, and the circle itself.
// The player taps a secret name; the person who has it moves into the empty
// seat and keeps their secret name (names belong to people; rules in logic/couch.ts). Secret names
// are never listed: the only clue is who answers a call. Players remember them.
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import type { Team, YwcContent } from './content';
import {
  callerOf, callName, couchCount, emptySeat, isWon, seatOf, type CouchSetup, type CouchState,
} from './logic/couch';
import type { PlayerRecord } from './logic/round';

interface PickProps {
  c: YwcContent;
  colour: Team | null; // the team's colour, once the leader has picked
  isLeader: boolean;
  leaderName: string;
  onPick: (t: Team) => void; // leader only
  onStart: () => void; // start my own couch (once a colour is picked)
}

/** A few short rules + the colour pick: only the 👑 leader's buttons work. */
export function TeamPick({ c, colour, isLeader, leaderName, onPick, onStart }: PickProps) {
  const win = c.teams[colour ?? 'r'];
  return (
    <div className="ywc-scroll">
      <div className="ywc-small">{c.text.section2}</div>
      <h2 style={{ margin: 0 }}>{c.text.couchTitle}</h2>
      <div className="ywc-card" style={{ display: 'grid', gap: 6, fontSize: 18, fontWeight: 800 }}>
        {c.text.rules.map((r) => <div key={r}>{r}</div>)}
        {/* A tiny picture of the goal: the couch full of one colour. */}
        <div aria-hidden style={{ textAlign: 'center', fontSize: 22, letterSpacing: 4, color: win.color }}>
          🛋️ {win.symbol}{win.symbol}{win.symbol}{win.symbol} = 🎉
        </div>
      </div>
      {colour ? (
        <>
          <div style={{ fontWeight: 900, fontSize: 20, textAlign: 'center' }}>
            {c.text.pickedColour}{' '}
            <span style={{ color: c.teams[colour].color }}>{c.teams[colour].symbol} {c.teams[colour].label}</span>
          </div>
          <div className="ywc-small" style={{ textAlign: 'center' }}>{c.text.sameNames}</div>
          <button onClick={onStart} style={{ minHeight: 56, fontSize: 20 }}>{c.text.startCouch}</button>
        </>
      ) : (
        <>
          <div style={{ fontWeight: 900 }}>{isLeader ? c.text.leaderPicksYou : c.text.leaderPicks(leaderName)}</div>
          {isLeader && <div className="ywc-small">{c.text.pickTeam}</div>}
          <div style={{ display: 'flex', gap: 10 }}>
            {(['r', 'b'] as Team[]).map((t) => (
              <button key={t} onClick={() => onPick(t)} disabled={!isLeader}
                style={{ flex: 1, minHeight: 64, fontSize: 22, background: c.teams[t].color, color: '#fff', opacity: isLeader ? 1 : 0.4 }}>
                {c.teams[t].symbol} {c.teams[t].label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

type LastMove = { caller: number; mover: number; name: number; until: number };

interface PlayProps {
  c: YwcContent;
  setup: CouchSetup;
  rec: PlayerRecord;
  paused: boolean;
  onSave: (change: Partial<PlayerRecord>) => void;
  onDone: () => void; // "See my team" after a win
}

/** The circle: call names (they start hidden) until the couch is yours. */
export function CouchPlay({ c, setup, rec, paused, onSave, onDone }: PlayProps) {
  const cc = c.couch;
  const team = rec.t as Team;
  const state: CouchState = { seats: rec.seats!, names: rec.names! };
  const realName = (person: number) => cc.namePool[setup.pool[person]];

  // Re-draw 5 times a second (countdowns and reveals).
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 200); return () => clearInterval(t); }, []);

  const [last, setLast] = useState<LastMove | null>(null);
  const [message, setMessage] = useState('');
  const moving = !!last && now < last.until;
  const won = isWon(state, setup.teams, team, cc.couchSize);
  const busy = moving || paused || won;

  const caller = callerOf(state);
  const empty = emptySeat(state);

  const call = (name: number) => {
    if (busy) return;
    const r = callName(state, name);
    if (!r.ok) { setMessage(c.text.selfCall); setTimeout(() => setMessage(''), 2500); return; }
    setMessage('');
    const win = isWon(r.next, setup.teams, team, cc.couchSize);
    onSave({
      seats: r.next.seats, names: r.next.names, turns: rec.turns + 1,
      cc: couchCount(r.next, setup.teams, team, cc.couchSize), ...(win ? { done: 1, won: 1 } : {}),
    });
    setLast({ caller: r.caller, mover: r.mover, name, until: Date.now() + cc.moveRevealMs });
  };
  const stuck = () => onSave({ done: 1 });

  // ---- the circle's size ----
  // Width = the box; height grows into spare room on tall phones (300-440 px),
  // which spreads the seats out so tokens don't overlap at the corners.
  const boxRef = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(355);
  const [h, setH] = useState(300);
  useEffect(() => {
    const el = boxRef.current;
    const scroller = el?.parentElement;
    if (!el || !scroller) return;
    const fit = () => {
      setW(el.clientWidth);
      setH(Math.round(Math.max(300, Math.min(440, scroller.clientHeight - 250))));
    };
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    ro.observe(scroller);
    fit();
    return () => ro.disconnect();
  }, []);
  const TW = 84, TH = 54; // token size
  const n = state.seats.length;
  // Seats sit clockwise around a rectangle: the couch (seats 0..couchSize-1)
  // side by side in the middle of the top edge, the other seats evenly down the right side,
  // along the bottom and up the left side.
  const rw = w - TW - 4, rh = h - TH - 8; // the rectangle the token centres sit on
  const others = n - cc.couchSize;
  const pos = (seat: number) => {
    let x: number, y: number;
    if (seat < cc.couchSize) {
      const gap = Math.min(rw / Math.max(1, cc.couchSize - 1), TW + 8); // cushions side by side
      x = (seat - (cc.couchSize - 1) / 2) * gap;
      y = -rh / 2;
    } else {
      let d = ((seat - cc.couchSize + 1) * (2 * rh + rw)) / (others + 1); // distance from the top-right corner
      if (d < rh) { x = rw / 2; y = -rh / 2 + d; } // right edge, going down
      else if ((d -= rh) < rw) { x = rw / 2 - d; y = rh / 2; } // bottom edge, going left
      else { d -= rw; x = -rw / 2; y = rh / 2 - d; } // left edge, going up
    }
    return { x: w / 2 + x, y: h / 2 + y };
  };

  // Only what the real game shows: the person who answers a call had that name. Nothing else is revealed.
  const revealed = (p: number) => moving && p === last!.mover;
  const names = [...state.names.keys()].sort((a, b) => realName(a).localeCompare(realName(b))); // secret names in play, A-Z

  return (
    <div className="ywc-scroll" style={{ gap: 6, paddingTop: 6 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minHeight: 48 }}>
        <span style={{ flex: 1, fontWeight: 900 }}>
          <span style={{ color: c.teams[team].color }}>{c.teams[team].symbol}</span> {c.teams[team].label} · {c.text.turns}: {rec.turns}
        </span>
      </div>

      <div ref={boxRef} style={{ position: 'relative', width: '100%', height: h, flex: 'none' }}>
        <div className="ywc-couch-label" style={{ left: w / 2, top: TH + 22 }}>⬆ 🛋️ {c.text.couchLabel} ⬆</div>
        {/* Whose turn, in words (the circle also marks the caller with 📣 and a thick outline). */}
        <div className="ywc-centre" role="status" style={{ left: w / 2, top: h / 2 + 14, width: rw - TW - 8 }}>
          {message ? <span className="pop" style={{ display: 'block', color: '#b3261e' }}>✗ {message}</span>
            : won ? c.text.youWin
            : moving ? <>{c.text.calledName(realName(last!.name), realName(last!.mover))}<br />→ 🪑</>
            : <>📣 {realName(caller)}’s seat<br />{c.text.calls}</>}
        </div>
        {/* Seat backs: brown cushions for the couch, plain chairs for the rest. */}
        {state.seats.map((_, seat) => {
          const p = pos(seat);
          const isCouch = seat < cc.couchSize;
          return <div key={`seat${seat}`} className={isCouch ? 'ywc-cushion' : 'ywc-chair'}
            style={{ left: p.x, top: p.y, width: TW + (isCouch ? 8 : 4), height: TH + (isCouch ? 10 : 4) }} />;
        })}
        {/* The empty seat. */}
        {(() => {
          const p = pos(empty);
          return <div className="ywc-empty" style={{ left: p.x, top: p.y, width: TW, height: TH }}>🪑<br />{c.text.emptySeat}</div>;
        })()}
        {/* People: keyed by person, so a move slides them to the new seat. */}
        {setup.teams.map((t, person) => {
          const p = pos(seatOf(state, person));
          const isCaller = person === caller && !won;
          const tm = c.teams[t];
          const style: CSSProperties = {
            left: p.x, top: p.y, width: TW, height: TH, background: tm.light, borderColor: tm.color,
            outline: isCaller ? '4px solid #1b1b1b' : undefined, outlineOffset: 2,
          };
          return (
            <div key={person} className="ywc-token" style={style} aria-label={`${realName(person)}, ${tm.label}${isCaller ? ', calls next' : ''}`}>
              <span className="ywc-badge" style={{ background: tm.color }}>{tm.letter}</span>
              {isCaller && <span className="ywc-caller" aria-hidden>📣</span>}
              <div className="ywc-real">{realName(person)}</div>
              <div className={revealed(person) ? 'ywc-secret ywc-secret-on' : 'ywc-secret'}>
                {revealed(person) ? realName(last!.name) : '🤫 ?'}
              </div>
            </div>
          );
        })}
      </div>

      {won ? (
        <button onClick={onDone} style={{ minHeight: 56, fontSize: 20 }}>➜</button>
      ) : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 6 }} aria-label={c.text.callPrompt}>
            {names.map((name) => (
              <button key={name} onClick={() => call(name)} disabled={busy}
                style={{ padding: '4px 2px', fontSize: 16, boxShadow: '0 3px 0 var(--ink)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {realName(name)}
              </button>
            ))}
          </div>
          {rec.turns >= cc.giveUpAfterTurns && (
            <button className="secondary" onClick={stuck} style={{ alignSelf: 'center' }}>{c.text.stuckButton}</button>
          )}
        </>
      )}
    </div>
  );
}
