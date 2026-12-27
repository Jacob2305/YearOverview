// Dev-only test page: /dev/round/ywc
// You + 0-5 bots on one team over the fake network. Bots answer part 1 after
// a random think; the 👑 leader bot (if a bot leads) picks the team's colour,
// the others wait for it; then they play 4 on a Couch with the solver (and
// some wrong calls, by skill), one call every few seconds.
// Controls: Restart, 🔀 Reshuffle names (a new seed = new people, seats and
// secret names), a seed box, Jump to part 2, who leads (you or a bot),
// bot count/skill/speed, put a bot offline, a cheat panel with the secret
// names, and the live shared data.
// Only this page can reshuffle: in a real game the team's circle comes from
// the round seed + the team id (the same for every teammate).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content, type Team } from './content';
import { Game } from './Game';
import { bestCall, callName, couchCount, isWon, makeSetup, minTurns } from './logic/couch';
import { circleSeed, colourKey, couchOf, newerRecord, recordKey, saveRecord, teamColour, type PlayerRecord, type ThemeHelp } from './logic/round';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee', 'Eli'];
// The round's time cap: keep the same as playMs in config/game.config.ts.
const CAP_MS = 300_000;
const c = content;

type Skill = 'weak' | 'normal' | 'strong';
/** Chance that a bot's call is a random (probably wrong) name instead of the best one. */
const MISTAKE: Record<Skill, number> = { weak: 0.45, normal: 0.2, strong: 0 };

function startBot(net: RoundNet, seed: string, clock: () => number, skill: Skill) {
  const key = recordKey(net.me.id);
  const setup = makeSetup(circleSeed(seed, net.me.teamId), c.couch.namePool.length, c.couch);
  let rec: PlayerRecord | null = null;
  let colour: Team | null = null;
  const think = (min: number, max: number) => clock() + min + Math.random() * (max - min);
  let nextAt = think(6000, 25_000);
  const off = net.onShared(net.me.teamId, (s) => { rec = newerRecord((s[key] as PlayerRecord | undefined) ?? null, rec); colour = teamColour(s); });
  const save = (change: Partial<PlayerRecord>) => {
    const next = saveRecord(rec, net.me.name, change);
    rec = next;
    net.updateShared<PlayerRecord>(key, (cur) => (cur && cur.v >= next.v ? saveRecord(cur, net.me.name, change) : next));
  };
  const t = setInterval(() => {
    if (clock() < nextAt || rec?.done) return;
    if (!rec || rec.s1 < 0) {
      save({ s1: (skill === 'weak' ? 2 : skill === 'normal' ? Math.floor(Math.random() * 2) : 0) as ThemeHelp });
      nextAt = think(3000, 8000);
      return;
    }
    const state = couchOf(rec);
    if (!rec.t || !state) {
      // Only the leader picks the colour; everyone else waits for it.
      if (!colour && net.leaderId === net.me.id) { colour = Math.random() < 0.5 ? 'r' : 'b'; net.setOnce(colourKey, colour); }
      if (!colour) { nextAt = think(500, 1000); return; }
      const team = colour;
      const s = setup.start;
      save({ t: team, seats: s.seats, names: s.names, turns: 0, cc: couchCount(s, setup.teams, team, c.couch.couchSize), min: minTurns(s, setup.teams, team, c.couch.couchSize) });
      nextAt = think(2000, 5000);
      return;
    }
    const team = rec.t;
    const best = bestCall(state, setup.teams, team, c.couch.couchSize);
    const name = best == null || Math.random() >= MISTAKE[skill] ? best : Math.floor(Math.random() * state.names.length);
    nextAt = think(2500, 6000);
    if (name == null) return;
    const r = callName(state, name);
    if (!r.ok) return; // called the caller's own name: try again next time
    const win = isWon(r.next, setup.teams, team, c.couch.couchSize);
    save({ seats: r.next.seats, names: r.next.names, turns: rec.turns + 1, cc: couchCount(r.next, setup.teams, team, c.couch.couchSize), ...(win ? { done: 1, won: 1 } : {}) });
    if (!win && rec.turns >= c.couch.giveUpAfterTurns + 5) save({ done: 1 }); // a bot that is hopelessly lost gives up
  }, 150);
  return () => { clearInterval(t); off(); };
}

const newSeed = () => `lab-${Math.random().toString(36).slice(2, 7)}`;

export function Lab() {
  const [seed, setSeed] = useState(newSeed);
  const [bots, setBots] = useState(3);
  const [skill, setSkill] = useState<Skill>('normal');
  const [speed, setSpeed] = useState(1);
  const [paused, setPaused] = useState(false);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [offline, setOffline] = useState<Record<string, boolean>>({});
  const [cheat, setCheat] = useState(false);
  const [botLeads, setBotLeads] = useState(false); // the first bot is the 👑 leader (fake net: first connected member)

  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const run = useMemo(() => {
    const you: NetPlayer = { id: 'me', name: 'You', connected: true };
    const botList: NetPlayer[] = BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }));
    const members: NetPlayer[] = botLeads && bots > 0 ? [botList[0], you, ...botList.slice(1)] : [you, ...botList];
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
  }, [bots, runKey, seed, botLeads]);
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { setResult(null); setOffline({}); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);
  useEffect(() => {
    const stops = run.members.filter((m) => m.id !== 'me').map((m) => startBot(run.fake.netFor(m.id), seed, run.clock, skill));
    return () => stops.forEach((s) => s());
  }, [run, seed, skill]);

  const [timeLeftMs, setTimeLeftMs] = useState(CAP_MS);
  useEffect(() => {
    const t = setInterval(() => setTimeLeftMs(Math.max(0, CAP_MS - run.clock())), 200);
    return () => clearInterval(t);
  }, [run]);

  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };

  const restart = () => setRunKey((k) => k + 1);
  const reshuffle = () => setSeed(newSeed()); // new seed -> fresh run with new names
  const jumpToPart2 = () => {
    myNet.updateShared<PlayerRecord>(recordKey('me'), (cur) => ({ ...saveRecord(null, 'You', { s1: 0 }), v: (cur?.v ?? 0) + 1 }));
  };

  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__ywcLab = { jumpTo: run.jumpTo, clock: run.clock, fake: run.fake, seed }; }, [run, seed]);

  // Cheat panel: who has which secret name in my circle right now (the whole team starts with the same).
  const mySetup = useMemo(() => makeSetup(circleSeed(seed, 'lab'), c.couch.namePool.length, c.couch), [seed]);
  const myState = couchOf(shared[recordKey('me')] as PlayerRecord | undefined) ?? mySetup.start;
  const nameOf = (p: number) => c.couch.namePool[mySetup.pool[p]];

  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: 375, height: 600, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}-${seed}-${botLeads}`} content={content} seed={seed} durationMs={CAP_MS}
          timeLeftMs={timeLeftMs} paused={paused} untimed net={myNet} onProgress={() => {}}
          onFinish={(r) => { console.log('[ywc] onFinish', r); setResult(r); }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 560, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>YWC lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button onClick={reshuffle}>🔀 Reshuffle names</button>
          <button className="secondary" onClick={jumpToPart2}>⏭ Jump to part 2</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
          <button className="secondary" onClick={() => run.jumpTo(CAP_MS - 10_000)}>⏩ 10 s before the cap</button>
          <button className="secondary" onClick={() => run.jumpTo(run.clock() + 25_000)}>⏩ +25 s (hint timers)</button>
        </div>
        <label className="row">Seed <input value={seed} onChange={(e) => setSeed(e.target.value)} style={{ flex: 1, minWidth: 120 }} /></label>
        <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label className="row"><input type="checkbox" checked={botLeads} disabled={bots === 0} onChange={(e) => setBotLeads(e.target.checked)} style={{ minHeight: 0 }} /> 👑 {BOT_NAMES[0]} (bot) is the leader and picks the colour</label>
        <label className="row">Bot skill <select value={skill} onChange={(e) => setSkill(e.target.value as Skill)}>
          <option value="weak">weak (many wrong calls)</option><option value="normal">normal</option><option value="strong">strong (perfect)</option>
        </select></label>
        {bots > 0 && (
          <div className="row" style={{ gap: 4 }}>
            Online:
            {run.members.filter((m) => m.id !== 'me').map((m) => (
              <button key={m.id} className="secondary" style={{ padding: '4px 10px' }} onClick={() => toggleOffline(m.id)}>
                {offline[m.id] ? `📴 ${m.name}` : `🟢 ${m.name}`}
              </button>
            ))}
          </div>
        )}
        <label>Speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={8} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label className="row"><input type="checkbox" checked={cheat} onChange={(e) => setCheat(e.target.checked)} style={{ minHeight: 0 }} /> Cheat: show my secret names</label>
        {cheat && (
          <div className="card" style={{ padding: 8 }}>
            {myState.seats.map((p, seat) => (
              <div key={seat}>Seat {seat}{seat < c.couch.couchSize ? ' 🛋️' : ''}: {p < 0 ? '(empty)' : `${nameOf(p)} (${mySetup.teams[p]}) → secret “${nameOf(myState.names[p])}”`}</div>
            ))}
          </div>
        )}
        {result && <div className="card" style={{ padding: 8, background: 'var(--sun)' }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{result.awards?.join(' · ')}<br />{JSON.stringify(result.stats)}</div>}
        <details>
          <summary>Live shared data</summary>
          <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{JSON.stringify(shared, null, 1)}</pre>
        </details>
      </div>
    </div>
  );
}
