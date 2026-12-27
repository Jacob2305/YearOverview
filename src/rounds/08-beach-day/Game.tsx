// Beach Day: everyone plays. Each player packs their OWN cooler on their own
// phone (one cooler per player, a different layout each, all solvable).
// The strip at the top shows every teammate; tap one to watch their cooler
// live and call out tips. The round ends when every online teammate has
// packed (or skipped) their cooler. Team score = squares filled / all squares.
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { BeachDayContent } from './content';
import { GameSurface } from '../../ui/GameSurface';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { CoolerBoard } from './Board';
import {
  everyoneDone, makeCooler, piecesFrom, recordKey, teamResult, teamRows, teamScore, toRecord,
  type CoolerRecord, type Piece,
} from './logic';

const fill = (s: string, name: string) => s.replace('{name}', name);

export function Game({ content: c, seed, timeLeftMs, paused, onProgress, onFinish, net: givenNet }: RoundProps<BeachDayContent>) {
  // Solo (no net): a team of one over an in-memory store, same code path as a real game.
  const net: RoundNet = useMemo(() => givenNet ?? createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }],
  }).netFor('me'), [givenNet]);
  const me = net.me;
  const { rows, cols } = c.cooler;
  const total = rows * cols;

  // Re-draw now and then: teammates going online/offline.
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 1000);
    return () => clearInterval(t);
  }, []);

  // ---- every teammate's cooler record (mine included) ----
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (s) => { setShared(s); setLoaded(true); }), [net, me.teamId]);

  // ---- my cooler ----
  const myBase = useMemo(() => makeCooler(c, seed, me.id), [c, seed, me.id]);
  const [mine, setMine] = useState<Piece[]>(myBase);
  const [myDone, setMyDone] = useState<0 | 1 | 2>(0);
  const restored = useRef(false);
  useEffect(() => {
    // After a reload: pick up where I left off.
    if (!loaded || restored.current) return;
    restored.current = true;
    const rec = shared[recordKey(me.id)] as CoolerRecord | undefined;
    if (rec) { setMine(piecesFrom(myBase, rec)); setMyDone(rec.d ?? 0); }
  }, [loaded, shared, me.id, myBase]);
  const save = (pieces: Piece[], d: 0 | 1 | 2) => {
    const rec = toRecord(me.name, pieces, d, total);
    setShared((s) => ({ ...s, [recordKey(me.id)]: rec })); // show it at once
    net.updateShared<CoolerRecord>(recordKey(me.id), () => rec).catch(() => {});
  };

  const timeUp = timeLeftMs <= 0;
  const [celebrate, setCelebrate] = useState(false);
  const onChange = (next: Piece[]) => {
    setMine(next);
    const packed = next.every((p) => p.at);
    if (packed) { setMyDone(1); setCelebrate(true); }
    save(next, packed ? 1 : 0);
  };

  // "Skip my cooler": first tap asks, second tap skips (so nobody is stuck).
  const [confirmSkip, setConfirmSkip] = useState(false);
  useEffect(() => {
    if (!confirmSkip) return;
    const t = setTimeout(() => setConfirmSkip(false), 4000);
    return () => clearTimeout(t);
  }, [confirmSkip]);
  const onSkip = () => {
    if (!confirmSkip) { setConfirmSkip(true); return; }
    setConfirmSkip(false);
    setMyDone(2);
    save(mine, 2);
  };

  // ---- the team ----
  const team = teamRows(shared, net.teammates);
  const doneCount = team.filter((r) => r.rec?.d).length;
  const allDone = loaded && everyoneDone(team);

  // Which cooler is on screen: mine, or a teammate's (spectating).
  const [view, setView] = useState<string>(me.id);
  // After packing: show "Cooler packed!" a moment, then watch a teammate who is still packing.
  useEffect(() => {
    if (!celebrate) return;
    const t = setTimeout(() => {
      setCelebrate(false);
      const next = team.find((r) => r.id !== me.id && r.connected && !r.rec?.d);
      if (next) setView(next.id);
    }, c.celebrateSec * 1000);
    return () => clearTimeout(t);
  }, [celebrate]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- progress (reporter only, ≤ 1/s) and the end (every phone, once) ----
  const isReporter = givenNet ? net.isReporter : true;
  const score = teamScore(team, total);
  const lastProgress = useRef({ at: 0, key: '' });
  useEffect(() => {
    if (!isReporter || !loaded) return;
    const key = `${score}|${doneCount}|${team.length}`;
    const now = Date.now();
    if (key === lastProgress.current.key || now - lastProgress.current.at < 1000) return;
    lastProgress.current = { at: now, key };
    onProgress?.(score, `${doneCount}/${team.length} coolers done`);
  });
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (loaded && (timeUp || allDone)) finish(teamResult(team, total));
  });

  // ---- screens ----
  const watching = view !== me.id ? team.find((r) => r.id === view) ?? null : null;
  const watchedPieces = useMemo(
    () => (watching ? piecesFrom(makeCooler(c, seed, watching.id), watching.rec) : null),
    [watching?.id, watching?.rec, c, seed], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const status = (rec: CoolerRecord | null) => (rec?.d === 1 ? '✓' : rec?.d === 2 ? '⏭' : `${rec?.f ?? 0}/${total}`);

  let line: React.ReactNode;
  let board: React.ReactNode;
  if (watching && watchedPieces) {
    line = (
      <div style={styles.line}>
        <span style={{ flex: 1 }}>{watching.rec?.d === 1 ? fill(c.watchingDone, watching.name) : watching.rec ? fill(c.watching, watching.name) : fill(c.watchingNotYet, watching.name)}</span>
        <button className="secondary small" style={styles.lineBtn} onClick={() => setView(me.id)}>{c.myCooler}</button>
      </div>
    );
    board = <CoolerBoard content={c} rows={rows} cols={cols} pieces={watchedPieces} hint={`${watching.name}: ${watching.rec?.f ?? 0}/${total}`} />;
  } else {
    line = myDone ? (
      <div style={styles.line}>
        <span style={{ flex: 1 }}>{myDone === 1 ? c.doneMine : c.skippedMine}</span>
      </div>
    ) : (
      <div style={{ ...styles.line, justifyContent: 'flex-end' }}>
        <button className="secondary small" style={styles.lineBtn} onClick={onSkip} disabled={timeUp || paused}>
          {confirmSkip ? c.skipConfirmText : c.skipText}
        </button>
      </div>
    );
    board = <CoolerBoard content={c} rows={rows} cols={cols} pieces={mine} onChange={myDone ? undefined : onChange} locked={paused || timeUp || !loaded} />;
  }

  return (
    <GameSurface style={{ background: 'linear-gradient(#bfe6ff, var(--bg) 45%, #ffe1b8)', fontFamily: 'var(--font)', color: 'var(--ink)' }}>
      <div style={styles.column}>
        {/* Team strip: tap a teammate to watch their cooler */}
        <div style={styles.strip} role="tablist" aria-label="Team coolers">
          {[...team].sort((a, b) => (a.id === me.id ? -1 : b.id === me.id ? 1 : 0)).map((r) => {
            const on = r.id === view;
            return (
              <button
                key={r.id} role="tab" aria-selected={on} onClick={() => setView(r.id)}
                style={{ ...styles.mate, background: on ? 'var(--sun)' : 'var(--card)', opacity: r.connected || r.rec ? 1 : 0.5 }}
              >
                <span style={{ fontWeight: 900 }}>{r.connected ? '' : '📴 '}{r.id === me.id ? c.you : r.name}</span>
                <span style={{ fontSize: 16 }}>{status(r.id === me.id ? toRecord(me.name, mine, myDone, total) : r.rec)}</span>
              </button>
            );
          })}
        </div>
        {line}
        <div style={{ position: 'relative', flex: 1, minHeight: 0 }}>{board}</div>
        {myDone !== 0 && !allDone && !timeUp && (
          <div style={styles.waiting}>{c.waitingTeam.replace('{done}', String(doneCount)).replace('{total}', String(team.length))}</div>
        )}
      </div>

      {celebrate && (
        <div style={styles.doneWrap}>
          <div className="card" style={{ textAlign: 'center', fontSize: 20 }}>
            <div style={{ fontSize: 30, fontWeight: 900 }}>{c.packedText}</div>
          </div>
        </div>
      )}
      {(allDone || timeUp) && loaded && (
        <div style={styles.doneWrap}>
          <div className="card" style={{ textAlign: 'center', fontSize: 20 }}>
            {team.every((r) => r.rec?.d === 1) && <div style={{ fontSize: 26, fontWeight: 900 }}>{c.allDoneText}</div>}
            <div>{teamResult(team, total).detail}</div>
          </div>
        </div>
      )}
    </GameSurface>
  );
}

const styles: Record<string, CSSProperties> = {
  column: { position: 'absolute', inset: 0, margin: '0 auto', maxWidth: 520, display: 'flex', flexDirection: 'column', paddingBottom: 'env(safe-area-inset-bottom, 0px)' },
  strip: { display: 'flex', gap: 6, overflowX: 'auto', padding: '10px 10px 4px', flex: 'none', touchAction: 'pan-x' },
  mate: {
    flex: 'none', minHeight: 48, minWidth: 72, padding: '4px 10px', border: '3px solid var(--ink)', borderRadius: 14,
    boxShadow: '0 3px 0 var(--ink)', display: 'grid', justifyItems: 'center', fontSize: 16, color: 'var(--ink)', lineHeight: 1.15,
  },
  line: { display: 'flex', alignItems: 'center', gap: 8, padding: '4px 12px', minHeight: 56, fontSize: 16, fontWeight: 800, flex: 'none' },
  lineBtn: { minHeight: 48, fontSize: 16 },
  waiting: { textAlign: 'center', fontSize: 16, fontWeight: 800, padding: '6px 12px 10px', flex: 'none' },
  doneWrap: { position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(43, 33, 24, 0.35)', zIndex: 10 },
};
