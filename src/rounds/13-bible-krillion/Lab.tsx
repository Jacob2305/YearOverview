// Dev-only test page: /dev/round/bible-krillion
// You + 0-5 bots on one team over the fake network. Each bot plays at its own
// pace (like a real player: wrong guesses that use no try, listed answers,
// sometimes freezing until the 30 s question clock runs out, retries under
// the pass mark, then waits).
// Controls: bot skill, speed, time cap, fake lag, put a bot offline, the live
// shared data and a box to try the answer matcher on any prompt.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { NetPlayer, RoundNet, RoundResult } from '../types';
import { createFakeNet } from '../../ui/fakeNet';
import { content, type Tier } from './content';
import { Game } from './Game';
import { bankFor, playedPrompts, TIERS, type BankPrompt } from './logic/bank';
import { attemptFor } from './logic/guess';
import {
  addTry, alreadyTried, newerRecord, nextPrompt, NO_ANSWER, questionKey, questionLeftMs, recordKey, rulesFor,
  type Attempt, type PlayerRecord, type Rules,
} from './logic/round';

const BOT_NAMES = ['Amy', 'Ben', 'Cy', 'Dee', 'Eli'];
// The round's safety cap: keep the same as playMs in config/game.config.ts.
const CAP_MS = 420_000;

type Skill = 'weak' | 'normal' | 'strong';
/**
 * Chance of each outcome per guess: [not on the list, skip, freeze, ...TIERS].
 * "Not on the list" uses no try (the bot guesses again a few seconds later);
 * "freeze" = the bot stops guessing until the question's 30 s run out (0 points).
 */
const SKILL: Record<Skill, number[]> = {
  weak: [0.45, 0.03, 0.12, 0.28, 0.09, 0.03, 0, 0],
  normal: [0.3, 0.03, 0.05, 0.22, 0.2, 0.12, 0.06, 0.02],
  strong: [0.15, 0, 0.02, 0.08, 0.25, 0.25, 0.17, 0.08],
};

/** A bot: every few seconds (of play clock) it guesses at its open question, with the same 30 s per question. */
function startBot(net: RoundNet, prompts: BankPrompt[], rules: Rules, clock: () => number, skill: Skill) {
  const key = recordKey(net.me.id);
  let rec: PlayerRecord | null = null;
  const think = () => 2500 + Math.random() * 6000;
  let nextAt = clock() + think();
  let open: { key: string; at: number; frozen: boolean } | null = null; // the bot's open question clock
  const off = net.onShared(net.me.teamId, (s) => { rec = newerRecord((s[key] as PlayerRecord | undefined) ?? null, rec); });
  const save = (i: number, attempt: Attempt) => {
    const next = addTry(rec, net.me.name, rules, i, attempt);
    if (!next) return;
    rec = next;
    open = null;
    nextAt = clock() + think();
    net.updateShared<PlayerRecord>(key, (cur) => addTry(cur, net.me.name, rules, i, attempt));
  };
  const t = setInterval(() => {
    const i = nextPrompt(rec, rules);
    if (i == null) return;
    const qKey = questionKey(rec, rules, i);
    if (open?.key !== qKey) open = { key: qKey, at: clock(), frozen: false };
    if (questionLeftMs(open, qKey, clock(), content.questionMs) <= 0) { save(i, NO_ANSWER); return; } // time's up
    if (open.frozen || clock() < nextAt) return;
    nextAt = clock() + think();
    const p = prompts[i];
    // Roll an outcome.
    let roll = Math.random(), pick = 0;
    const w = SKILL[skill];
    while (pick < w.length - 1 && roll >= w[pick]) { roll -= w[pick]; pick++; }
    if (pick === 0) return; // a guess that's not on the list: no try used, guess again
    if (pick === 1) { save(i, NO_ANSWER); return; } // skip
    if (pick === 2) { open.frozen = true; return; } // freeze until time runs out
    const tier: Tier = TIERS[pick - 3];
    const pool = p.answers.filter((a) => a.tier === tier && !alreadyTried(rec, p.prompt.id, a.name));
    if (!pool.length) return; // nothing new in that tier: guess again
    save(i, attemptFor(p, content.points, p.answers.indexOf(pool[Math.floor(Math.random() * pool.length)])));
  }, 150);
  return () => { clearInterval(t); off(); };
}

export function Lab() {
  const prompts = useMemo(() => playedPrompts(content.prompts), []);
  const rules = useMemo(() => rulesFor(content, prompts.map((p) => p.prompt.id)), [prompts]);
  const [bots, setBots] = useState(3);
  const [skill, setSkill] = useState<Skill>('normal');
  const [speed, setSpeed] = useState(1);
  const [lag, setLag] = useState(0);
  const [paused, setPaused] = useState(false);
  const [durationMs, setDurationMs] = useState(CAP_MS);
  const [runKey, setRunKey] = useState(0);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [offline, setOffline] = useState<Record<string, boolean>>({});

  const speedRef = useRef(speed); speedRef.current = speed;
  const pausedRef = useRef(paused); pausedRef.current = paused;
  const run = useMemo(() => {
    const members: NetPlayer[] = [{ id: 'me', name: 'You', connected: true }, ...BOT_NAMES.slice(0, bots).map((n, i) => ({ id: `bot${i + 1}`, name: n, connected: true }))];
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
  const myNet = useMemo(() => run.fake.netFor('me'), [run]);
  useEffect(() => { run.fake.setLag(lag); }, [run, lag]);
  useEffect(() => { setResult(null); setOffline({}); }, [run]);
  useEffect(() => myNet.onShared('lab', setShared), [myNet]);
  useEffect(() => {
    const stops = run.members.slice(1).map((m) => startBot(run.fake.netFor(m.id), prompts, rules, run.clock, skill));
    return () => stops.forEach((s) => s());
  }, [run, prompts, rules, skill]);

  const [timeLeftMs, setTimeLeftMs] = useState(durationMs);
  useEffect(() => {
    const t = setInterval(() => setTimeLeftMs(Math.max(0, durationMs - run.clock())), 200);
    return () => clearInterval(t);
  }, [run, durationMs]);

  const toggleOffline = (id: string) => {
    const now = !offline[id];
    run.fake.setConnected(id, !now);
    setOffline((o) => ({ ...o, [id]: now }));
  };

  // For browser test scripts.
  useEffect(() => { (window as unknown as Record<string, unknown>).__bkLab = { jumpTo: run.jumpTo, clock: run.clock, fake: run.fake }; }, [run]);

  // ---- matcher test box ----
  const [testPrompt, setTestPrompt] = useState(content.prompts[0].id);
  const [testText, setTestText] = useState('');
  const testBank = useMemo(() => bankFor(content.prompts.find((p) => p.id === testPrompt)!), [testPrompt]);
  const testResult = (() => {
    const r = testBank.match(testText);
    const name = (i: number) => `${testBank.answers[i].name} (${content.tiers[testBank.answers[i].tier].label}, ${content.points[testBank.answers[i].tier]})`;
    if (r.kind === 'exact') return `✅ exact: ${name(r.index)}`;
    if (r.kind === 'fuzzy') return `🤔 did you mean: ${name(r.index)} (${r.distance} edits)`;
    if (r.kind === 'ambiguous') return `❓ ambiguous: ${r.indexes.map(name).join(' | ')}`;
    return r.kind === 'empty' ? '…' : '❌ not on the list';
  })();

  const restart = () => setRunKey((k) => k + 1);
  return (
    <div style={{ display: 'flex', gap: 24, padding: 16, alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div className="round-stage" style={{ width: 375, height: 553, border: '6px solid var(--ink)', borderRadius: 24, flex: 'none' }}>
        <Game key={`${runKey}-${bots}-${durationMs}`} content={content} seed={`lab-${runKey}`} durationMs={durationMs}
          timeLeftMs={timeLeftMs} paused={paused} net={myNet} onProgress={() => {}}
          onFinish={(r) => { console.log('[bible-krillion] onFinish', r); setResult(r); }} />
      </div>
      <div style={{ flex: 1, minWidth: 300, maxWidth: 560, display: 'grid', gap: 10, fontSize: 16 }}>
        <a href="/dev">← Dev</a>
        <h2 style={{ margin: 0 }}>Bible Krillion lab</h2>
        <div className="row">
          <button onClick={restart}>↻ Restart</button>
          <button className="secondary" onClick={() => setPaused((p) => !p)}>{paused ? '▶ Play' : '⏸ Pause'}</button>
          <button className="secondary" onClick={() => run.jumpTo(durationMs - 10_000)}>⏩ 10 s before the cap</button>
          <button className="secondary" onClick={() => run.jumpTo(run.clock() + 25_000)}>⏩ +25 s (test the question clock)</button>
        </div>
        <label className="row">Bots <select value={bots} onChange={(e) => setBots(Number(e.target.value))}>{[0, 1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select></label>
        <label className="row">Bot skill <select value={skill} onChange={(e) => setSkill(e.target.value as Skill)}>
          <option value="weak">weak (usually run out of tries)</option><option value="normal">normal</option><option value="strong">strong (pass fast)</option>
        </select></label>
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
        <label className="row">Time cap <select value={durationMs} onChange={(e) => { setDurationMs(Number(e.target.value)); restart(); }}>
          <option value={CAP_MS}>{CAP_MS / 1000} s (real)</option><option value={Math.round(CAP_MS * 0.15)}>×0.15 (simulate)</option>
        </select></label>
        <label>Bot speed ×{speed.toFixed(2)}<br /><input type="range" min={0.25} max={8} step={0.25} value={speed} onChange={(e) => setSpeed(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <label>Fake lag {lag} ms<br /><input type="range" min={0} max={2000} step={100} value={lag} onChange={(e) => setLag(Number(e.target.value))} style={{ width: '100%' }} /></label>
        <div className="card" style={{ padding: 8 }}>
          <strong>Try the matcher</strong>
          <div className="row">
            <select value={testPrompt} onChange={(e) => setTestPrompt(e.target.value)}>
              {content.prompts.map((p) => <option key={p.id} value={p.id}>{p.id}{p.enabled ? '' : ' (off)'}</option>)}
            </select>
            <input value={testText} onChange={(e) => setTestText(e.target.value)} placeholder="type an answer" style={{ flex: 1, minWidth: 120 }} />
          </div>
          <div>{testResult}</div>
        </div>
        {result && <div className="card" style={{ padding: 8, background: 'var(--sun)' }}><strong>onFinish:</strong> {result.score}/100 · {result.detail}<br />{result.awards?.join(' · ')}<br />{JSON.stringify(result.stats)}</div>}
        <details open>
          <summary>Live shared data</summary>
          <pre style={{ fontSize: 11, maxHeight: 320, overflow: 'auto', background: '#fff', padding: 6, border: '2px solid var(--ink)', borderRadius: 8 }}>{JSON.stringify(shared, null, 1)}</pre>
        </details>
      </div>
    </div>
  );
}
