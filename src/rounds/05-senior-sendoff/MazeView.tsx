// Part 4: the maze, at the team's own pace (no turn clock).
// One phone steers a senior all the way to their college; every other phone
// spectates the same foggy view and shouts directions. Then the next player
// (steererFor) takes the next senior. The steerer may also tap "Pass to next".
// Controls (per phone, remembered in localStorage):
//  - swipe (default): swipe anywhere on the maze; the senior slides cell by
//    cell until a junction, a corner, a dead end or a college (slideNext).
//    A new swipe while sliding turns at the next cell where it can. Tap = stop.
//  - arrows: 4 buttons, one cell per tap (hold to repeat slowly).
//  - arrow keys on a laptop: one cell per press.
// The steering phone sends the senior's cell to the team (sendState) and saves
// it now and then (POS_KEY), so if it passes or goes offline the next player
// carries on from there.
// Arrow helper: once a senior has walked for `hintAfterMs` (shared seniorAt +
// net.roundElapsedMs(), so the same on every phone), an arrow next to the
// senior points toward their college, for everyone on the team.
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import type { RoundNet } from '../types';
import type { SeniorSendoffContent } from './content';
import { arrowMove, cellIndex, distancesFrom, hintAngle, nextStepToward, sameCell, slideNext, step, wallPath, type Dir, type Maze } from './logic/maze';
import { bestPos, deliver, hintShows, passTurn, POS_KEY, steererFor, type Pos, type TeamState } from './logic/round';
import { useAnimationFrame } from '../../ui/hooks';

const SWIPE_PX = 24; // a finger has to move this far to count as a swipe
const HOLD_MS = 350; // arrows: hold this long before the button starts repeating
const JUMP_CELLS = 8; // teammates' view: further behind than this, jump instead of walking
type Controls = 'swipe' | 'arrows';
type Walk = { dir: Dir | null; queued: Dir | null };
const IDLE: Walk = { dir: null, queued: null };
const fill = (t: string, name: string, college: string) => t.replace('{name}', name).replace('{college}', college);

function loadControls(key: string): Controls {
  try { return localStorage.getItem(key) === 'arrows' ? 'arrows' : 'swipe'; } catch { return 'swipe'; }
}

export function MazeView({ c, maze, st, net, now, savedPos, paused, timeUp, change }: {
  c: SeniorSendoffContent;
  maze: Maze;
  st: TeamState;
  net: RoundNet;
  now: number; // net.roundElapsedMs()
  savedPos: unknown; // shared[POS_KEY]
  paused: boolean;
  timeUp: boolean;
  change: (fn: (cur: TeamState) => TeamState | undefined) => void;
}) {
  const m = c.maze;
  const C = m.cellPx;
  const me = net.me;
  const senior = Math.min(st.senior, m.seniors.length - 1);
  const who = m.seniors[senior];
  const goal = maze.goals[senior];
  const done = st.part === 5;
  const steerer = steererFor(st.turn, net.teammates) ?? { id: me.id, name: me.name, connected: true };
  const iSteer = steerer.id === me.id && !done && !timeUp;
  // Who steers after this turn (same as the steerer = a team of one: no "Up next", no Pass).
  const upNext = steererFor(st.turn + 1, net.teammates);
  const alone = !upNext || upNext.id === steerer.id;

  // ---- swipe or arrows (this phone only) ----
  const [controls, setControls] = useState<Controls>(() => loadControls(m.controlsKey));
  const toggleControls = () => {
    const next: Controls = controls === 'swipe' ? 'arrows' : 'swipe';
    setControls(next);
    walk.current = IDLE;
    try { localStorage.setItem(m.controlsKey, next); } catch { /* private mode: just not remembered */ }
  };

  // ---- everyone's reports of where the senior is ----
  const [states, setStates] = useState<Record<string, unknown>>({});
  useEffect(() => net.onStates(me.teamId, setStates), [net, me.teamId]);
  const reported = bestPos(senior, [savedPos, ...Object.values(states)], maze.start);

  // ---- my own senior while I steer ----
  const [, setMine] = useState<Pos | null>(null); // only to re-draw after a step
  const mineRef = useRef<Pos | null>(null);
  const walk = useRef<Walk>(IDLE); // the swipe slide in progress
  const ownKey = useRef(''); // which turn+senior `mine` belongs to
  const takeoverN = useRef(-1); // step count when I took over (before my first move)
  const key = `${st.turn}:${senior}`;
  if (iSteer && ownKey.current !== key) {
    // My turn just started (or I took over): carry on from the newest known spot.
    ownKey.current = key;
    mineRef.current = bestPos(senior, [reported, mineRef.current], maze.start);
    takeoverN.current = mineRef.current.n;
    walk.current = IDLE;
  }
  // The last player's final spot may arrive a moment after the hand-over: take it if I haven't moved yet.
  if (iSteer && mineRef.current && mineRef.current.n === takeoverN.current && reported.n > mineRef.current.n) {
    mineRef.current = reported;
    takeoverN.current = reported.n;
  }
  if (!iSteer) ownKey.current = '';

  // ---- teammates' view: walk cell by cell after the reports (never through walls) ----
  const [shown, setShown] = useState<Pos>(reported);
  const reportedRef = useRef(reported);
  reportedRef.current = reported;
  useEffect(() => {
    if (iSteer) return;
    const t = setInterval(() => setShown((cur) => {
      const target = reportedRef.current;
      if (sameCell(cur, target)) return cur.s === target.s && cur.n === target.n ? cur : target;
      const far = distancesFrom(maze, target)[cellIndex(maze, cur)];
      if (cur.s !== target.s || far < 0 || far > JUMP_CELLS) return target;
      const d = nextStepToward(maze, cur, target);
      if (d === null) return target;
      const n = step(cur, d);
      return { ...cur, x: n.x, y: n.y };
    }), m.slideMs);
    return () => clearInterval(t);
  }, [iSteer, maze, m.slideMs]);

  const pos = iSteer && mineRef.current?.s === senior ? mineRef.current : shown;

  // Send my spot to the team (≤10/s) and save it every 1.5 s.
  const dirty = useRef(false);
  const saved = useRef(0);
  useEffect(() => {
    if (!iSteer) return;
    const save = () => {
      const p = mineRef.current;
      if (!p || p.n === saved.current) return;
      saved.current = p.n;
      net.updateShared<Pos>(POS_KEY, (cur) => (cur && cur.s === p.s && cur.n >= p.n ? undefined : p)).catch(() => {});
    };
    const t1 = setInterval(() => { if (dirty.current && mineRef.current) { dirty.current = false; net.sendState(mineRef.current); } }, 100);
    const t2 = setInterval(save, 1500);
    return () => { clearInterval(t1); clearInterval(t2); save(); };
  }, [iSteer, net]);

  // ---- one cell that way (every control ends up here) ----
  const arrived = useRef(''); // turn+senior that already reached the college
  const moveOne = (d: Dir): boolean => {
    const p = mineRef.current;
    if (!p || !iSteer || paused || arrived.current === key) return false;
    const n = arrowMove(maze, p, d);
    if (!n) return false;
    const next = { s: senior, n: p.n + 1, x: n.x, y: n.y };
    mineRef.current = next;
    setMine(next);
    dirty.current = true;
    if (sameCell(n, goal)) {
      arrived.current = key;
      walk.current = IDLE;
      change((cur) => deliver(c, cur, senior, me.name, net.roundElapsedMs()));
    }
    return true;
  };
  const moveRef = useRef(moveOne);
  moveRef.current = moveOne; // timers and key handlers always use the newest one

  // ---- swipe: start a slide, or turn at the next possible cell ----
  const acc = useRef(0);
  const swipe = (d: Dir) => {
    if (walk.current.dir !== null) { walk.current = { ...walk.current, queued: d }; return; }
    if (!moveOne(d)) return;
    acc.current = 0;
    walk.current = mineRef.current ? slideNext(maze, mineRef.current, d, null, maze.goals, m.slideRoundCorners) : IDLE;
  };
  useAnimationFrame(iSteer && !paused, (dt) => {
    const dir = walk.current.dir;
    if (dir === null) return;
    acc.current += dt * 1000;
    if (acc.current < m.slideMs) return;
    acc.current = 0;
    if (!moveOne(dir) || !mineRef.current) { walk.current = IDLE; return; }
    walk.current = slideNext(maze, mineRef.current, dir, walk.current.queued, maze.goals, m.slideRoundCorners);
  });

  const gesture = useRef<{ x: number; y: number; swiped: boolean; last: Dir | null } | null>(null);
  const swipeOn = iSteer && controls === 'swipe';
  const onDown = (e: PointerEvent<HTMLDivElement>) => {
    if (!swipeOn) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesture.current = { x: e.clientX, y: e.clientY, swiped: false, last: null };
  };
  const onMove = (e: PointerEvent<HTMLDivElement>) => {
    const g = gesture.current;
    if (!g) return;
    const dx = e.clientX - g.x, dy = e.clientY - g.y;
    if (Math.hypot(dx, dy) < SWIPE_PX) return;
    const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
    // Keep the finger down and swipe another way to turn again.
    gesture.current = { x: e.clientX, y: e.clientY, swiped: true, last: d };
    if (d !== g.last) swipe(d);
  };
  const onUp = () => {
    if (gesture.current && !gesture.current.swiped) walk.current = IDLE; // a tap stops
    gesture.current = null;
  };

  // ---- arrows: one cell per tap, hold to repeat slowly ----
  const hold = useRef<{ t1?: ReturnType<typeof setTimeout>; t2?: ReturnType<typeof setInterval> }>({});
  const stopHold = () => { clearTimeout(hold.current.t1); clearInterval(hold.current.t2); hold.current = {}; };
  const startHold = (d: Dir) => {
    stopHold();
    moveOne(d);
    hold.current.t1 = setTimeout(() => {
      hold.current.t2 = setInterval(() => moveRef.current(d), m.arrowRepeatMs);
    }, HOLD_MS);
  };
  useEffect(() => stopHold, []);
  useEffect(() => { if (!iSteer || controls !== 'arrows') stopHold(); }, [iSteer, controls]);

  // ---- arrow keys on a laptop: one cell per press ----
  useEffect(() => {
    if (!iSteer) return;
    const keys: Record<string, Dir> = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3 };
    let lastAt = 0;
    const down = (e: KeyboardEvent) => {
      const d = keys[e.key];
      if (d === undefined) return;
      e.preventDefault();
      if (e.repeat && performance.now() - lastAt < m.arrowRepeatMs) return; // a held key walks slowly
      lastAt = performance.now();
      walk.current = IDLE;
      moveRef.current(d);
    };
    window.addEventListener('keydown', down);
    return () => window.removeEventListener('keydown', down);
  }, [iSteer, m.arrowRepeatMs]);

  // ---- "Pass to next": the same senior goes to the next player (steerer only) ----
  const passOn = () => {
    if (!iSteer || alone || paused) return;
    walk.current = IDLE;
    stopHold();
    const p = mineRef.current;
    if (p) {
      net.sendState(p);
      net.updateShared<Pos>(POS_KEY, (cur) => (cur && cur.s === p.s && cur.n >= p.n ? undefined : p)).catch(() => {});
    }
    const turn = st.turn;
    change((cur) => passTurn(cur, turn, net.roundElapsedMs()));
  };

  // ---- drawing ----
  const walls = useMemo(() => wallPath(maze, C), [maze, C]);
  const deliveredSet = new Set(st.delivered.map((d) => d.s));
  const map = useMemo(() => (
    <svg width={maze.cols * C} height={maze.rows * C} style={{ display: 'block', overflow: 'visible' }} aria-hidden>
      <rect x={0} y={0} width={maze.cols * C} height={maze.rows * C} fill="#f7f0db" />
      {/* Start */}
      <rect x={maze.start.x * C + 4} y={maze.start.y * C + 4} width={C - 8} height={C - 8} rx={10} fill="#cfe8ff" />
      <text x={(maze.start.x + 0.5) * C} y={(maze.start.y + 0.5) * C + 9} fontSize={26} textAnchor="middle">🏠</text>
      {/* Colleges: a labelled square each */}
      {maze.goals.map((g, i) => {
        const isGoal = i === senior && !done;
        const label = `${deliveredSet.has(i) ? '✓ ' : ''}${m.seniors[i].college}`;
        return (
          <g key={i}>
            <rect x={g.x * C + 3} y={g.y * C + 3} width={C - 6} height={C - 6} rx={8}
              fill={deliveredSet.has(i) ? '#bdebc9' : '#ffe08a'} stroke="#3d2a00" strokeWidth={isGoal ? 5 : 2} strokeDasharray={isGoal ? '' : '6 4'} />
            <text x={(g.x + 0.5) * C} y={(g.y + 0.5) * C + 10} fontSize={26} textAnchor="middle">🏛️</text>
            <text x={(g.x + 0.5) * C} y={g.y * C - 4} fontSize={16} fontWeight={900} textAnchor="middle"
              fill="#1b1b1b" stroke="#fff" strokeWidth={4} paintOrder="stroke">{label}</text>
          </g>
        );
      })}
      <path d={walls} fill="none" stroke="#2f6b3f" strokeWidth={8} strokeLinecap="round" />
    </svg>
    // eslint-disable-next-line react-hooks/exhaustive-deps
  ), [maze, walls, C, senior, done, st.delivered.length]);

  const see = m.seeCells * C;
  const lastDelivered = st.delivered[st.delivered.length - 1];
  const celebrate = lastDelivered && now - lastDelivered.at < m.celebrateMs ? m.seniors[lastDelivered.s] : null;
  // Arrow helper (same on every phone: shared seniorAt + the shared play clock).
  const hint = !done && !timeUp && hintShows(st, now, m.hintAfterMs) ? hintAngle(maze, pos, goal, m.hintFollowsPath) : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
      {/* Who, where to, and who's steering */}
      <div style={s.bar}>
        {done ? (
          <div style={{ fontSize: 20, fontWeight: 900 }}>{c.text.allDone}</div>
        ) : (
          <>
            <div style={{ fontSize: 19, fontWeight: 900, lineHeight: 1.2 }}>🎓 {c.text.lead} {who.name} {c.text.to} {who.college}</div>
            {timeUp ? (
              <div style={{ fontSize: 16 }}>{c.text.timeUp}</div>
            ) : iSteer ? (
              <div style={{ ...s.role, background: '#d9f7e3', borderColor: '#2c8a4f' }}>
                🕹️ {c.text.yourTurn} <span style={{ fontWeight: 700 }}>{controls === 'swipe' ? c.text.swipeHint : c.text.arrowHint}</span>
              </div>
            ) : (
              <div style={{ ...s.role, background: '#2b2f6b', borderColor: '#2b2f6b', color: '#fff' }}>
                {c.text.spectating} {steerer.name} {c.text.isSteering} {who.name}. <span style={{ fontWeight: 700 }}>📣 {c.text.shout}</span>
              </div>
            )}
            {!alone && !timeUp && upNext && (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontSize: 16 }}>
                <span>{c.text.upNext} <b>{upNext.id === me.id ? c.text.you : upNext.name}</b></span>
                {iSteer && <button className="secondary small" style={s.toggle} onClick={passOn}>{c.text.passOn}</button>}
              </div>
            )}
          </>
        )}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 2 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, flex: 1 }}>
            {m.seniors.map((x, i) => (
              <span key={i} style={{ ...s.chip, ...(deliveredSet.has(i) ? { background: '#bdebc9' } : i === senior && !done ? { background: '#ffe08a' } : {}) }}>
                {deliveredSet.has(i) ? '✓' : i === senior && !done ? '▶' : '·'} {x.name}
              </span>
            ))}
          </div>
          {iSteer && (
            <button className="secondary" style={s.toggle} onClick={toggleControls}>
              {controls === 'swipe' ? c.text.useArrows : c.text.useSwipe}
            </button>
          )}
        </div>
      </div>

      {/* The view: map moves under the senior, who stays in the middle */}
      <div style={{ ...s.view, cursor: swipeOn ? 'grab' : 'default' }}
        onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}>
        <div style={{
          position: 'absolute', left: '50%', top: '50%',
          transform: `translate(${-(pos.x + 0.5) * C}px, ${-(pos.y + 0.5) * C}px)`,
          transition: `transform ${m.slideMs}ms linear`,
        }}>{map}</div>
        {/* Fog of war: only a small circle around the senior */}
        <div style={{
          position: 'absolute', inset: 0, pointerEvents: 'none',
          background: `radial-gradient(circle at 50% 50%, transparent ${see * 0.65}px, rgba(14,16,48,0.8) ${see}px, #0e1030 ${see * 1.3}px)`,
        }} />
        {/* Arrow helper: a big arrow round the senior, pointing toward the college */}
        {hint !== null && (
          <>
            <div style={{ ...s.hintArrow, transform: `translate(-50%, -50%) rotate(${hint}deg) translateY(-${Math.round(C * 1.15)}px)` }} aria-hidden>
              <svg width={44} height={52} viewBox="0 0 44 52" style={{ display: 'block' }}>
                <path d="M22 2 L42 26 L30 26 L30 50 L14 50 L14 26 L2 26 Z" fill="#ffd23f" stroke="#1b1b1b" strokeWidth={4} strokeLinejoin="round" />
              </svg>
            </div>
            <div className="pop" style={s.hintLine} role="status">{fill(c.text.hint, who.name, who.college)}</div>
          </>
        )}
        {/* The senior */}
        <div style={s.senior}>
          <div style={{ fontSize: 30, lineHeight: 1 }}>🧑‍🎓</div>
          <div style={s.nameTag}>{who.name}</div>
        </div>
        {/* Minimap: roughly where you are (no walls, no college: they find it themselves) */}
        <div style={{ ...s.mini, width: 64, height: Math.round((64 * maze.rows) / maze.cols) }} aria-label="map">
          <div style={{ ...s.dot, left: `${((maze.start.x + 0.5) / maze.cols) * 100}%`, top: `${((maze.start.y + 0.5) / maze.rows) * 100}%`, fontSize: 10 }}>🏠</div>
          <div style={{ ...s.dot, left: `${((pos.x + 0.5) / maze.cols) * 100}%`, top: `${((pos.y + 0.5) / maze.rows) * 100}%`, width: 10, height: 10, background: '#ff5a5a', border: '2px solid #fff', borderRadius: 99 }} />
        </div>
        {/* Not my turn: a clear label on the view too */}
        {!iSteer && !done && !timeUp && <div style={s.spectating}>{c.text.spectatingTag}</div>}
        {/* Arrow buttons: one cell per tap */}
        {iSteer && controls === 'arrows' && (
          <div style={s.pad}>
            {([[0, '⬆️', c.text.arrowUp, 2, 1], [3, '⬅️', c.text.arrowLeft, 1, 2], [2, '⬇️', c.text.arrowDown, 2, 2], [1, '➡️', c.text.arrowRight, 3, 2]] as const).map(([d, icon, label, col, row]) => (
              <button key={d} aria-label={label} style={{ ...s.arrow, gridColumn: col, gridRow: row }}
                onPointerDown={(e) => { e.preventDefault(); startHold(d); }}
                onPointerUp={stopHold} onPointerLeave={stopHold} onPointerCancel={stopHold}
                onContextMenu={(e) => e.preventDefault()}>{icon}</button>
            ))}
          </div>
        )}
        {celebrate && (
          <div key={lastDelivered.at} className="pop" style={s.celebrate}>{fill(c.text.madeIt, celebrate.name, celebrate.college)}</div>
        )}
        {(done || timeUp) && !celebrate && (
          <div className="pop" style={s.celebrate}>{!done ? c.text.timeUp : st.delivered.length >= m.seniors.length ? c.text.allDone : c.text.mazeOver}<br /><span style={{ fontSize: 16, fontWeight: 700 }}>{c.text.waiting}</span></div>
        )}
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  // Side padding keeps the bar about 560px wide (centred) on a big screen.
  bar: { padding: '6px max(10px, calc((100% - 560px) / 2))', background: '#fff8e6', borderBottom: '3px solid var(--ink)', display: 'flex', flexDirection: 'column', gap: 2 },
  chip: { border: '2px solid var(--ink)', borderRadius: 999, padding: '0 8px', fontSize: 16, fontWeight: 800, background: '#fff' },
  view: { position: 'relative', flex: 1, minHeight: 0, overflow: 'hidden', background: '#0e1030', touchAction: 'none' },
  senior: { position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -62%)', textAlign: 'center', pointerEvents: 'none' },
  nameTag: { fontSize: 16, fontWeight: 900, background: '#fff', border: '2px solid var(--ink)', borderRadius: 8, padding: '0 6px', marginTop: 2, whiteSpace: 'nowrap' },
  role: { border: '3px solid', borderRadius: 10, padding: '4px 8px', fontSize: 16, fontWeight: 900, lineHeight: 1.25 },
  spectating: { position: 'absolute', left: 'max(8px, calc((100% - 560px) / 2))', top: 8, background: 'rgba(43,47,107,0.9)', color: '#fff', border: '2px solid #fff', borderRadius: 999, padding: '2px 10px', fontSize: 16, fontWeight: 900, pointerEvents: 'none' },
  mini: { position: 'absolute', right: 'max(8px, calc((100% - 560px) / 2))', top: 8, border: '2px solid #fff', borderRadius: 6, background: 'rgba(255,255,255,0.15)', pointerEvents: 'none' },
  dot: { position: 'absolute', transform: 'translate(-50%, -50%)', lineHeight: 1 },
  toggle: { minHeight: 48, padding: '4px 10px', fontSize: 16, whiteSpace: 'nowrap', flex: 'none' },
  // Arrow pad: up on top, left/down/right below, in the bottom-right corner (keeps the senior visible).
  pad: { position: 'absolute', right: 'max(8px, calc((100% - 560px) / 2))', bottom: 8, display: 'grid', gridTemplateColumns: 'repeat(3, 56px)', gridTemplateRows: 'repeat(2, 56px)', gap: 4 },
  arrow: {
    width: 56, height: 56, padding: 0, fontSize: 26, borderRadius: 14, border: '3px solid var(--ink)', background: 'rgba(255,255,255,0.85)',
    touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none',
  },
  // The arrow is drawn pointing up and turned round the middle of the view (where the senior stands).
  hintArrow: { position: 'absolute', left: '50%', top: '50%', pointerEvents: 'none', filter: 'drop-shadow(0 0 6px #fff)' },
  // Between the "Spectating" tag (top left) and the minimap (top right).
  hintLine: {
    position: 'absolute', left: 'max(8px, calc((100% - 560px) / 2))', right: 'max(84px, calc((100% - 560px) / 2 + 76px))', top: 44,
    background: '#ffd23f', color: '#1b1b1b', border: '3px solid var(--ink)', borderRadius: 12, padding: '4px 8px',
    fontSize: 17, fontWeight: 900, textAlign: 'center', lineHeight: 1.2, pointerEvents: 'none',
  },
  celebrate: {
    position: 'absolute', left: 'max(12px, calc((100% - 480px) / 2))', right: 'max(12px, calc((100% - 480px) / 2))', bottom: 16, background: '#fff', border: '3px solid var(--ink)', borderRadius: 16,
    padding: '10px 12px', textAlign: 'center', fontSize: 20, fontWeight: 900, boxShadow: '0 5px 0 var(--ink)', pointerEvents: 'none',
  },
};
