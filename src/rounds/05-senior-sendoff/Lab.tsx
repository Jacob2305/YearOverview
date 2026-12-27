// Dev-only test page: /dev/round/senior-sendoff
// You + 0-4 bots on one team over the fake network. Bots find answers now
// and then, and walk the maze one cell at a time when it is their turn
// (a bot steers its senior all the way to the college; no turn clock)
// (smart bots step toward the college more often). Controls: jump to a part, bots, bot
// skill, speed, lag, put a bot offline, pause, untimed (no countdown, default on), live shared data.
// In the maze, "Skip to the arrow helper" moves the clock to hintAfterMs after the current senior started.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content as c } from './content';
import { Game } from './Game';
import { canMove, makeMaze, nextStepToward, sameCell, step, type Dir, type Maze } from './logic/maze';
import {
  addFound, bestPos, deliver, newState, partTotals, POS_KEY, readState, SHARED_KEY, steererFor,
  type Part, type Pos, type TeamState,
} from './logic/round';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee'];
// Timed mode: like the old playMs. Untimed mode: the hidden safety cap (~20 min).
const PLAY_MS = 330_000;
const CAP_MS = 20 * 60_000;

/** A bot: guesses answers every few seconds; steers the senior on its turns. */
function startBot(net: RoundNet, maze: Maze, clock: () => number, skill: number) {
  let shared: Record<string, unknown> = {};
  let states: Record<string, unknown> = {};
  const offA = net.onShared(net.me.teamId, (v) => { shared = v; });
  const offB = net.onStates(net.me.teamId, (v) => { states = v; });
  let nextGuess = clock() + 2000 + Math.random() * 4000;
  let mine: { key: string; pos: Pos } | null = null;
  let nextStep = 0;
  const change = (fn: (cur: TeamState) => TeamState | undefined) => net.updateShared<TeamState>(SHARED_KEY, (cur) => fn(readState(cur)));

  const t = setInterval(() => {
    if (!net.teammates.find((m) => m.id === net.me.id)?.connected) return; // offline
    const now = clock();
    const st = readState(shared[SHARED_KEY]);
    if (st.part <= 3) {
      if (now < nextGuess) return;
      nextGuess = now + 2500 + Math.random() * 5000;
      if (Math.random() > skill) return; // a wrong guess
      const part = st.part as 1 | 2 | 3;
      const all = part === 1 ? c.part1.answers.map((a) => a.id) : part === 2 ? c.part2.words : c.part3.answers.map((a) => a.id);
      const left = all.filter((id) => !st.found[part - 1].some((f) => f.id === id));
      if (left.length) change((cur) => addFound(c, cur, part, left[Math.floor(Math.random() * left.length)], net.me.name, clock()));
      return;
    }
    if (st.part !== 4 || steererFor(st.turn, net.teammates)?.id !== net.me.id) { mine = null; return; }
    // My turn in the maze.
    const key = `${st.turn}:${st.senior}`;
    if (mine?.key !== key) mine = { key, pos: bestPos(st.senior, [shared[POS_KEY], ...Object.values(states), mine?.pos], maze.start) };
    if (now < nextStep) return;
    nextStep = now + c.maze.slideMs * (1 + Math.random());
    const goal = maze.goals[st.senior];
    const p = mine.pos;
    const open = ([0, 1, 2, 3] as Dir[]).filter((d) => canMove(maze, p, d));
    const d = Math.random() < skill ? nextStepToward(maze, p, goal) : open[Math.floor(Math.random() * open.length)];
    if (d === null || d === undefined) return;
    const n = step(p, d);
    mine.pos = { s: st.senior, n: p.n + 1, x: n.x, y: n.y };
    net.sendState(mine.pos);
    if (mine.pos.n % 8 === 0) { const q = mine.pos; net.updateShared<Pos>(POS_KEY, (cur) => (cur && cur.s === q.s && cur.n >= q.n ? undefined : q)); }
    if (sameCell(n, goal)) { const s = st.senior; change((cur) => deliver(c, cur, s, net.me.name, clock())); }
  }, 50);
  return () => { clearInterval(t); offA(); offB(); };
}

/** The shared state as if the team had just reached `part` (earlier parts all found). */
function stateAt(part: Part, now: number): TeamState {
  const st = newState();
  const found = [c.part1.answers.map((a) => a.id), c.part2.words, c.part3.answers.map((a) => a.id)];
  for (let i = 0; i < part - 1 && i < 3; i++) st.found[i] = found[i].map((id) => ({ id, by: 'Lab' }));
  return { ...st, part, partAt: now, turnAt: now, seniorAt: now };
}

export function Lab() {
  const [bots, setBots] = useState(2);
  const [skill, setSkill] = useState(0.5);
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [paused, setPaused] = useState(false);
  const [untimed, setUntimed] = useState(true);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const seed = `lab-${runKey}`;
  const maze = useMemo(() => makeMaze(seed, c.maze, c.maze.seniors.length), [seed]);

  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'a-me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
    const fake = createFakeNet({ teams: [{ id: 'lab', name: 'Lab', color: '#e8505b', symbol: '●', members }] });
    let elapsed = 0, last = performance.now();
    const clock = () => {
      const now = performance.now();
      if (!pausedRef.current) elapsed += (now - last) * speedRef.current;
      last = now;
      return elapsed;
    };
    fake.setClock(clock);
    return { fake, members, clock, jumpTo: (ms: number) => { clock(); elapsed = Math.max(0, ms); } };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bots, runKey]);
  const myNet = useMemo(() => run.fake.netFor('a-me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setOffline({}); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);
  useEffect(() => {
    const stops = run.members.slice(1).map((m) => startBot(run.fake.netFor(m.id), maze, run.clock, skill));
    return () => stops.forEach((s) => s());
  }, [run, maze, skill]);

  const totalMs = untimed ? CAP_MS : PLAY_MS;
  const [timeLeftMs, setTimeLeftMs] = useState(totalMs);
  useEffect(() => {
    const t = setInterval(() => setTimeLeftMs(Math.max(0, totalMs - run.clock())), 200);
    return () => clearInterval(t);
  }, [run, totalMs]);

  const jumpToPart = (part: Part) => {
    const now = run.clock();
    myNet.updateShared(SHARED_KEY, () => stateAt(part, now));
    myNet.updateShared(POS_KEY, () => null);
  };
  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };
  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__saLab = { jumpTo: run.jumpTo, jumpToPart, clock: run.clock, maze }; });

  const st = readState(shared[SHARED_KEY]);
  const restart = () => setRunKey((k) => k + 1);
  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: 375, height: 600, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}`} content={c} seed={seed} durationMs={totalMs}
          timeLeftMs={timeLeftMs} paused={paused} untimed={untimed} net={myNet} onProgress={() => {}}
          onFinish={(r) => { console.log('[senior-sendoff] onFinish', r); setResult(r); }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 560, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>Senior Sendoff lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
          <button className="secondary" onClick={() => run.jumpTo(totalMs - 10_000)}>⏩ 10 s before time up / End now</button>
          <label className="row"><input type="checkbox" checked={untimed} onChange={(e) => setUntimed(e.target.checked)} /> Untimed (no countdown)</label>
        </div>
        <div className="row">
          Jump to part:
          {([1, 2, 3, 4] as Part[]).map((p) => <button key={p} className="secondary" onClick={() => jumpToPart(p)}>{p}</button>)}
          {st.part === 4 && (
            <button className="secondary" onClick={() => run.jumpTo(Math.max(run.clock(), st.seniorAt + c.maze.hintAfterMs))}>
              🧭 Skip to the arrow helper ({c.maze.hintAfterMs / 1000} s on this senior)
            </button>
          )}
        </div>
        <div>Now: part {st.part} · found {st.found.map((f, i) => `${f.length}/${partTotals(c)[i]}`).join(' · ')} · turn {st.turn} · senior {st.senior} · delivered {st.delivered.length}</div>
        <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label>Bot skill {Math.round(skill * 100)}% (chance a guess is right / a step goes toward the college)<br />
          <input type="range" min={0} max={1} step={0.05} value={skill} onChange={(e) => setSkill(Number(e.target.value))} style={{ width: '100%' }} /></label>
        {bots > 0 && (
          <div className="row" style={{ gap: 4 }}>
            Online:
            {run.members.slice(1).map((m) => (
              <button key={m.id} className="secondary" style={{ padding: '4px 10px' }} onClick={() => toggleOffline(m.id)}>
                {offline[m.id] ? `📴 ${m.name}` : `🟢 ${m.name}`}
              </button>
            ))}
          </div>
        )}
        <label>Speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={8} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label>Fake lag {lag} ms<br /><input type="range" min={0} max={2000} step={100} value={lag} onChange={(e) => setLag(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <div>Steering order (by id): {[...run.members].sort((a, b) => (a.id < b.id ? -1 : 1)).map((m) => m.name).join(' → ')}</div>
        {result && <div className="card" style={{ padding: 8, background: 'var(--sun)' }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{result.awards?.join(' · ')}<br />{JSON.stringify(result.stats)}</div>}
        <details>
          <summary>Live shared data</summary>
          <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{JSON.stringify(shared, null, 1)}</pre>
        </details>
      </div>
    </div>
  );
}
