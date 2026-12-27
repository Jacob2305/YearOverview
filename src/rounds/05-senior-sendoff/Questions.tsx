// Parts 1-3: type names (parts 1 and 3) or build words from tiles (part 2).
// Every phone can answer; found answers are shared with the whole team.
import { useMemo, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import type { Answer, SeniorSendoffContent } from './content';
import { checkWord, judgeName, matchName } from './logic/answers';
import type { Found } from './logic/round';
import { makeRng } from '../../ui/rng';

type Msg = { text: string; good: boolean; key: number };

function Message({ msg }: { msg: Msg | null }) {
  if (!msg) return <div style={{ minHeight: 30 }} />;
  return (
    <div key={msg.key} role="alert" className="pop"
      style={{ ...s.msg, background: msg.good ? '#d9f7e3' : '#ffe1e1', borderColor: msg.good ? '#2c8a4f' : '#c0392b' }}>
      {msg.good ? '✅ ' : '❌ '}{msg.text}
    </div>
  );
}

/** Parts 1 and 3: type names; each correct one fills a slot. */
export function NamePart({ c, question, answers, found, otherAnswers, onAdd }: {
  c: SeniorSendoffContent;
  question: string;
  answers: Answer[];
  found: Found[];
  otherAnswers?: Answer[]; // part 3: names from part 1 get a friendlier message
  onAdd: (id: string) => void;
}) {
  const [draft, setDraft] = useState('');
  const [msg, setMsg] = useState<Msg | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const say = (text: string, good: boolean) => setMsg((m) => ({ text, good, key: (m?.key ?? 0) + 1 }));

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const typed = draft.trim();
    const g = judgeName(typed, answers, found.map((f) => f.id), c.typoMinLength);
    if (g.kind === 'empty') say(c.text.empty, false);
    else if (g.kind === 'already') say(c.text.alreadyFound, false);
    else if (g.kind === 'new') { onAdd(g.id); say(`${answers.find((a) => a.id === g.id)?.name}!`, true); }
    else if (otherAnswers && matchName(typed, otherAnswers, c.typoMinLength)) say(`${typed} ${c.text.wasThere}`, false);
    else say(`"${typed}" ${c.text.notOne}`, false);
    setDraft('');
    inputRef.current?.focus({ preventScroll: true }); // keep the keyboard open
  };

  return (
    <div style={s.col}>
      <div className="card" style={s.question}>{question}</div>
      <div style={s.slots}>
        {answers.map((a, i) => {
          const f = found.find((x) => x.id === a.id);
          return (
            <div key={a.id} style={{ ...s.slot, ...(f ? s.slotFound : {}) }} aria-label={f ? a.name : `name ${i + 1} not found yet`}>
              {f ? (
                <>
                  <div className="pop" style={{ fontSize: 22, fontWeight: 900 }}>✓ {a.name}</div>
                  <div style={{ fontSize: 16 }}>{c.text.foundBy} {f.by}</div>
                </>
              ) : (
                <div style={{ fontSize: 26, fontWeight: 900, opacity: 0.5 }}>?</div>
              )}
            </div>
          );
        })}
      </div>
      <form onSubmit={submit} style={{ display: 'flex', gap: 6 }}>
        <input ref={inputRef} value={draft} maxLength={30} onChange={(e) => setDraft(e.target.value)}
          placeholder={c.text.placeholder} aria-label={question}
          autoCapitalize="words" autoCorrect="off" autoComplete="off" spellCheck={false} enterKeyHint="go"
          style={{ flex: 1, minWidth: 0, width: 0 }} />
        <button type="submit" style={{ flex: 'none' }}>{c.text.enter}</button>
      </form>
      <Message msg={msg} />
    </div>
  );
}

/** Part 2: tap the initial tiles to build words. */
export function WordPart({ c, seed, found, onAdd }: {
  c: SeniorSendoffContent; seed: string; found: Found[]; onAdd: (word: string) => void;
}) {
  const tiles = useMemo(() => {
    // Shuffle so the tiles don't already spell one of the words.
    const rng = makeRng(`${seed}:secret-angel-tiles`);
    const words = c.part2.words.map((w) => w.toUpperCase());
    let out = rng.shuffle(c.part2.tiles);
    for (let i = 0; i < 10 && words.includes(out.join('')); i++) out = rng.shuffle(c.part2.tiles);
    return out;
  }, [seed, c.part2.tiles, c.part2.words]);
  const [placed, setPlaced] = useState<number[]>([]); // tile indexes, in tap order
  const [msg, setMsg] = useState<Msg | null>(null);
  const say = (text: string, good: boolean) => setMsg((m) => ({ text, good, key: (m?.key ?? 0) + 1 }));
  const foundWords = found.map((f) => f.id);

  const tap = (i: number) => {
    if (placed.includes(i)) return;
    const next = [...placed, i];
    if (next.length < tiles.length) { setPlaced(next); return; }
    // All tiles placed: check the word, then clear for the next one.
    const word = next.map((k) => tiles[k]).join('');
    const r = checkWord(word, c.part2.words, foundWords);
    if (r === 'new') { onAdd(word); say(`${word}!`, true); }
    else if (r === 'already') say(`${word}: ${c.text.alreadyFound}`, false);
    else say(`${word} ${c.text.notAWord}`, false);
    setPlaced([]);
  };

  return (
    <div style={s.col}>
      <div className="card" style={s.question}>{c.part2.question}</div>
      <div style={{ fontSize: 16 }}>{c.text.tapTiles}</div>
      {/* The word being built. Tap a letter to take it back. */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        {tiles.map((_, k) => {
          const t = placed[k];
          return (
            <button key={k} className="secondary" aria-label={t === undefined ? 'empty' : `take back ${tiles[t]}`}
              onClick={() => t !== undefined && setPlaced(placed.filter((x) => x !== t))}
              style={{ ...s.tile, borderStyle: t === undefined ? 'dashed' : 'solid', boxShadow: 'none' }}>
              {t === undefined ? '' : tiles[t]}
            </button>
          );
        })}
      </div>
      {/* The tiles. */}
      <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>
        {tiles.map((t, i) => (
          <button key={i} onClick={() => tap(i)} disabled={placed.includes(i)} style={s.tile} aria-label={`letter ${t}`}>{t}</button>
        ))}
      </div>
      <button className="secondary" onClick={() => setPlaced([])} style={{ alignSelf: 'center' }}>{c.text.clear}</button>
      <Message msg={msg} />
      <div style={{ fontWeight: 900 }}>{c.text.wordsFound}: {foundWords.length}/{c.part2.words.length}</div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        {c.part2.words.map((_, i) => {
          const f = found[i];
          return (
            <div key={i} style={{ ...s.chip, ...(f ? s.slotFound : {}) }}>
              {f ? <>✓ {f.id} <span style={{ fontWeight: 400 }}>· {f.by}</span></> : '_ _ _ _'}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const s: Record<string, CSSProperties> = {
  // Side padding keeps the questions about 560px wide (centred) on a big screen.
  col: { display: 'flex', flexDirection: 'column', gap: 10, padding: '10px max(10px, calc((100% - 560px) / 2))', flex: 1, minHeight: 0, overflow: 'auto' },
  question: { padding: 12, fontSize: 20, fontWeight: 900, lineHeight: 1.25 },
  slots: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 },
  slot: {
    minHeight: 64, border: '3px dashed var(--ink)', borderRadius: 14, background: 'rgba(255,255,255,0.6)',
    display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 4, textAlign: 'center',
  },
  slotFound: { borderStyle: 'solid', background: '#d9f7e3', borderColor: '#2c8a4f' },
  msg: { border: '3px solid', borderRadius: 12, padding: '6px 10px', fontWeight: 800, fontSize: 18, overflowWrap: 'anywhere' },
  tile: { width: 64, height: 64, fontSize: 30, fontWeight: 900, padding: 0 },
  chip: { border: '3px dashed var(--ink)', borderRadius: 999, padding: '4px 12px', fontWeight: 900, fontSize: 18, background: 'rgba(255,255,255,0.6)' },
};
