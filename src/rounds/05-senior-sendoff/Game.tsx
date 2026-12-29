// Senior Sendoff: every phone of the team plays together.
// Parts 1-3 (questions): any phone can answer; found answers go into the
// team's shared progress (SHARED_KEY) so everyone sees them at once.
// Part 4 (maze): one player at a time steers a senior to their college, at
// the team's own pace (see MazeView.tsx). Part clocks use net.roundElapsedMs(),
// so they match on every phone and stop while the host pauses.
// No timer (`untimed`): no round countdown is shown and there are no points
// for time; the round ends itself when every senior is at college. timeLeftMs
// is then only a hidden safety cap (it reaches 0 if the host presses End now).
import { useEffect, useMemo, useRef, useState } from 'react';
import type { RoundNet, RoundProps } from '../types';
import type { SeniorSendoffContent } from './content';
import { createFakeNet } from '../../ui/fakeNet';
import { useFinishOnce } from '../../ui/hooks';
import { useSkipSection } from '../../ui/skipSection';
import { makeMaze } from './logic/maze';
import { addFound, advance, partTotals, POS_KEY, readState, resultOf, scoreOf, SHARED_KEY, skipSenior, type Part, type TeamState } from './logic/round';
import { NamePart, WordPart } from './Questions';
import { MazeView } from './MazeView';

// Side padding that keeps content about 560px wide (centred) on a big screen.
const side = (px: number) => `max(${px}px, calc((100% - 560px) / 2))`;
const clock = (ms: number) => { const sec = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`; };

export function Game({ content: c, seed, timeLeftMs, paused, untimed, onProgress, onFinish, net: givenNet }: RoundProps<SeniorSendoffContent>) {
  // Solo (no net, e.g. the generic dev harness): a team of one in memory, same code path.
  const net: RoundNet = useMemo(() => givenNet ?? createFakeNet({
    teams: [{ id: 'solo', name: 'Solo', color: '#e8505b', symbol: '●', members: [{ id: 'me', name: 'You', connected: true }] }],
  }).netFor('me'), [givenNet]);
  const me = net.me;
  const maze = useMemo(() => makeMaze(seed, c.maze, c.maze.seniors.length), [seed, c.maze]);

  // Re-draw 4 times a second (part clocks, teammates online/offline).
  const [, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((x) => x + 1), 250);
    return () => clearInterval(t);
  }, []);

  const [shared, setShared] = useState<Record<string, unknown>>({});
  const [loaded, setLoaded] = useState(false);
  useEffect(() => net.onShared(me.teamId, (v) => { setShared(v); setLoaded(true); }), [net, me.teamId]);
  const st = readState(shared[SHARED_KEY]);
  const change = (fn: (cur: TeamState) => TeamState | undefined) => {
    net.updateShared<TeamState>(SHARED_KEY, (cur) => fn(readState(cur))).catch(() => {});
  };

  const now = net.roundElapsedMs();
  const timeUp = timeLeftMs <= 0;
  const partMs = now - st.partAt;

  // ---- parts 1-3: a "Show answers & move on" button after a while (never moves on by itself) ----
  const revealAfter = st.part <= 3 ? c.revealAfterMs[st.part - 1] : null;
  const reveal = () => { const part = st.part; change((cur) => advance(cur, part, net.roundElapsedMs(), true)); };
  // The leader's skip: parts 1-3 move on (answers shown in the banner), the maze goes on with the next senior.
  useSkipSection(loaded && !timeUp && st.part <= 4,
    () => (st.part <= 3 ? reveal() : change((cur) => skipSenior(c, cur, st.senior, net.roundElapsedMs()))),
    st.part === 4 ? c.text.skipSenior : undefined);
  const add = (part: 1 | 2 | 3) => (id: string) => change((cur) => addFound(c, cur, part, id, me.name, net.roundElapsedMs()));

  // ---- progress (reporter only, on change) and the end ----
  const score = scoreOf(c, st);
  const note = st.part <= 3
    ? `Part ${st.part} · ${st.found[st.part - 1].length}/${partTotals(c)[st.part - 1]}`
    : `Maze · ${st.delivered.length}/${c.maze.seniors.length} at college`;
  const lastNote = useRef('');
  useEffect(() => {
    if (!loaded || !net.isReporter || lastNote.current === `${score}|${note}`) return;
    lastNote.current = `${score}|${note}`;
    onProgress?.(score, note);
  });
  // Every phone calls onFinish once; the core only uses the reporter's.
  const { finish } = useFinishOnce(onFinish);
  useEffect(() => {
    if (!loaded) return;
    const allIn = st.part === 5 && partMs >= c.maze.celebrateMs;
    if (allIn || timeUp) finish(resultOf(c, st, now));
  });

  // ---- screens ----
  let body;
  if (!loaded) body = <div style={{ margin: 'auto', fontSize: 22, fontWeight: 900 }}>…</div>;
  else if (st.part === 1) body = <NamePart key={1} c={c} question={c.part1.question} answers={c.part1.answers} found={st.found[0]} onAdd={add(1)} />;
  else if (st.part === 2) body = <WordPart c={c} seed={seed} found={st.found[1]} onAdd={add(2)} />;
  else if (st.part === 3) body = <NamePart key={3} c={c} question={c.part3.question} answers={c.part3.answers} found={st.found[2]} otherAnswers={c.part1.answers} onAdd={add(3)} />;
  else body = <MazeView c={c} maze={maze} st={st} net={net} now={now} savedPos={shared[POS_KEY]} paused={paused} timeUp={timeUp} change={change} />;

  // The previous part's answers if the team moved on without them.
  const prev = (st.part - 1) as Part;
  const prevAnswers = prev === 1 ? c.part1.answers.map((a) => a.name) : prev === 2 ? c.part2.words : prev === 3 ? c.part3.answers.map((a) => a.name) : [];
  const showBanner = loaded && st.part > 1 && st.part <= 4 && partMs < c.partDoneShowMs;
  const partTitle = st.part === 1 ? c.part1.title : st.part === 2 ? c.part2.title : st.part === 3 ? c.part3.title : c.maze.title;

  return (
    <div style={{ position: 'absolute', inset: 0, display: 'flex', flexDirection: 'column', background: 'linear-gradient(#e9f1ff, #fff4dc)', color: 'var(--ink)', paddingBottom: 'env(safe-area-inset-bottom)' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, padding: `6px ${side(10)}`, fontWeight: 900, borderBottom: '3px solid var(--ink)', background: '#fff' }}>
        <span>{c.text.brand}</span>
        <span style={{ fontWeight: 800 }}>{st.part <= 4 ? partTitle : ''}</span>
        {untimed ? <span /> : <span aria-label="time left" style={{ whiteSpace: 'nowrap' }}>⏱ {clock(timeLeftMs)}</span>}
      </div>
      {showBanner && (
        <div className="pop" style={{ margin: `6px ${side(10)} 0`, padding: '6px 10px', border: '3px solid #2c8a4f', borderRadius: 12, background: '#d9f7e3', fontWeight: 800 }}>
          {c.text.partDone}
          {st.revealed.includes(prev) && <> {c.text.answersWere} {prevAnswers.join(', ')}</>}
        </div>
      )}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column' }}>{body}</div>
      {loaded && revealAfter !== null && !timeUp && partMs >= revealAfter && (
        <button className="secondary" onClick={reveal} style={{ margin: `0 ${side(10)} 8px` }}>
          {c.text.revealButton}
        </button>
      )}
    </div>
  );
}
