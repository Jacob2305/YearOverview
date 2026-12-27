import type { CSSProperties } from 'react';
import type { TeamRoundResult } from '../types';
import type { SeniorSendoffContent } from './content';

const clock = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.round(sec) % 60).padStart(2, '0')}`;

/** Results (host and phones): the seniors, the words, the colleges and how every team did.
 *  Text grows with the space it gets: 16px on a phone, up to 30px on a TV. */
export function ResultView({ content: c, results }: { content: SeniorSendoffContent; seed: string; results?: TeamRoundResult[] }) {
  const seniors = [...c.part1.answers, ...c.part3.answers].map((a) => a.name);
  const rows = (results ?? []).filter((r) => r.latest).sort((a, b) => (b.latest?.score ?? 0) - (a.latest?.score ?? 0));
  return (
    <div style={{ containerType: 'inline-size' }}>
      <div style={s.wrap}>
        <h2 style={{ textAlign: 'center', margin: 0, fontSize: '1.4em' }}>{c.resultTitle}</h2>
        <div style={s.names}>
          {seniors.map((n) => (
            <span key={n} style={s.name}>🎓 <span style={s.initial}>{n[0]}</span>{n.slice(1)}</span>
          ))}
        </div>
        <div style={{ textAlign: 'center' }}>
          <b>{c.wordsLabel}</b>{' '}
          {c.part2.words.map((w) => <span key={w} style={s.word}>{w}</span>)}
        </div>
        <div style={s.box}>
          <b>{c.collegesLabel}</b>
          <div style={s.colleges}>
            {c.maze.seniors.map((x) => <div key={x.name}>🏛️ <b>{x.name}</b> → {x.college}</div>)}
          </div>
        </div>
        {rows.map((r, i) => {
          const st = r.latest?.stats ?? {};
          return (
            <div key={r.teamId} style={{ ...s.row, borderLeftColor: r.color }}>
              <span style={s.rank}>{i + 1}</span>
              <div style={{ minWidth: 0 }}>
                <div style={s.team}><span style={{ color: r.color }}>{r.symbol}</span> {r.name}</div>
                <div style={s.small}>
                  <span style={s.nowrap}>🎓 {st.delivered ?? 0}/{c.maze.seniors.length}</span> · <span style={s.nowrap}>⏱ {clock(st.secs ?? 0)}</span>
                </div>
              </div>
              <div style={s.score}>{r.latest?.score ?? 0} pts</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  wrap: { display: 'flex', flexDirection: 'column', gap: '0.5em', fontSize: 'clamp(16px, 3cqi, 30px)', lineHeight: 1.25 },
  names: { display: 'flex', flexWrap: 'wrap', gap: '0.2em 0.7em', justifyContent: 'center', fontSize: '1.2em', fontWeight: 900 },
  name: { whiteSpace: 'nowrap' },
  initial: { background: 'var(--sun)', borderRadius: 6, padding: '0 4px', textDecoration: 'underline' },
  word: { display: 'inline-block', background: 'var(--card)', border: '3px solid var(--ink)', borderRadius: 999, padding: '0 0.5em', fontWeight: 900, margin: 3 },
  box: { background: '#fffdf6', border: '3px solid #3b2a20', borderRadius: 12, padding: '0.4em 0.6em' },
  colleges: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(14em, 1fr))', gap: '0 1em' },
  row: {
    display: 'grid', gridTemplateColumns: 'auto 1fr auto', alignItems: 'center', gap: '0 0.6em',
    padding: '0.35em 0.6em', background: '#fffdf6', border: '3px solid #3b2a20', borderLeftWidth: '0.45em', borderRadius: 12,
  },
  rank: { fontWeight: 900, fontSize: '1.3em', minWidth: '1em', textAlign: 'center' },
  team: { fontWeight: 900, overflowWrap: 'anywhere' },
  small: { fontSize: 'max(16px, 0.8em)', opacity: 0.8 },
  score: { fontWeight: 900, fontSize: '1.15em', whiteSpace: 'nowrap' },
  nowrap: { whiteSpace: 'nowrap' },
};
