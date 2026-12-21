// Builds the four seeded puzzles. Same seed -> same puzzles for every team.
import { makeRng } from '../../ui/rng';
import type { EscapeRoomContent } from './content';

export interface CountPuzzle {
  kind: 'count';
  emoji: string; // the thing to count
  label: string;
  cells: (string | null)[]; // the room grid, row by row (null = empty)
  answer: number;
}
export interface SequencePuzzle {
  kind: 'sequence';
  numbers: number[]; // the visible numbers
  next: number; // the full next number
  answer: number; // its last digit
}
export interface CipherPuzzle {
  kind: 'cipher';
  a: string; // emoji A
  b: string; // emoji B
  aVal: number;
  bVal: number;
  sum: string; // e.g. "🍕 + 🎸 − 1"
  answer: number;
}
export interface StainPuzzle {
  kind: 'stain';
  noteText: string; // first words of the verse
  before: string; // reference text before the stain
  after: string; // reference text after the stain
  reveal: string; // full reference
  wall: { text: string; reveal: string }[];
  answer: number;
}
export type Puzzle = CountPuzzle | SequencePuzzle | CipherPuzzle | StainPuzzle;

// Remembers the last seed this device saw, so ResultView can show the code
// even though it is only given `content` (works on the device that played/tested).
let lastSeed: string | null = null;
export const rememberSeed = (seed: string) => {
  lastSeed = seed;
};
export const getLastSeed = () => lastSeed;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** Evaluates "A + B - 1" style sums left to right. */
function evalSum(sum: string, a: number, b: number): number {
  const tokens = sum.trim().split(/\s+/);
  let total = 0;
  let sign = 1;
  for (const t of tokens) {
    if (t === '+') sign = 1;
    else if (t === '-') sign = -1;
    else {
      const v = t === 'A' ? a : t === 'B' ? b : Number(t);
      total += sign * (Number.isFinite(v) ? v : 0);
    }
  }
  return total;
}

export function makePuzzles(content: EscapeRoomContent, seed: string): Puzzle[] {
  const rng = makeRng(`${seed}:escape-room`);

  // 1. Count
  const c = content.count;
  const target = rng.pick(c.items);
  const others = c.items.filter((it) => it.emoji !== target.emoji);
  const total = c.cols * c.rows;
  const answer1 = clamp(rng.int(c.minTarget, c.maxTarget), 1, Math.min(9, total));
  const spots = new Set(rng.shuffle(Array.from({ length: total }, (_, i) => i)).slice(0, answer1));
  const cells: (string | null)[] = [];
  for (let i = 0; i < total; i++) {
    if (spots.has(i)) cells.push(target.emoji);
    else if (rng.next() < c.emptyChance || others.length === 0) cells.push(null);
    else cells.push(rng.pick(others).emoji);
  }
  const count: CountPuzzle = { kind: 'count', emoji: target.emoji, label: target.label, cells, answer: answer1 };

  // 2. Sequence
  const s = content.sequence;
  const start = rng.int(s.minStart, s.maxStart);
  const step = rng.int(s.minStep, s.maxStep);
  const numbers = Array.from({ length: s.shown }, (_, i) => start + i * step);
  const next = start + s.shown * step;
  const sequence: SequencePuzzle = { kind: 'sequence', numbers, next, answer: next % 10 };

  // 3. Cipher: keep trying until the answer is a single digit 0-9
  const k = content.cipher;
  const pair = rng.pick(k.pairs);
  let aVal = 1;
  let bVal = 2;
  let sumText = 'A + B';
  for (let tries = 0; tries < 100; tries++) {
    const a = rng.int(k.minValue, k.maxValue);
    const b = rng.int(k.minValue, k.maxValue);
    const sum = rng.pick(k.sums);
    const v = evalSum(sum, a, b);
    if (a !== b && v >= 0 && v <= 9) {
      aVal = a;
      bVal = b;
      sumText = sum;
      break;
    }
  }
  const cipher: CipherPuzzle = {
    kind: 'cipher',
    a: pair[0],
    b: pair[1],
    aVal,
    bVal,
    sum: sumText
      .trim()
      .split(/\s+/)
      .map((t) => (t === 'A' ? pair[0] : t === 'B' ? pair[1] : t === '-' ? '−' : t))
      .join(' '),
    answer: clamp(evalSum(sumText, aVal, bVal), 0, 9),
  };

  // 4. Coffee stain over one digit of a verse reference
  const st = content.stain;
  const verse = rng.pick(st.verses);
  const digitSpots = [...verse.reveal].map((ch, i) => (/\d/.test(ch) ? i : -1)).filter((i) => i >= 0);
  const pos = digitSpots.length ? rng.pick(digitSpots) : -1;
  const decoys = rng.shuffle(st.verses.filter((v) => v !== verse)).slice(0, Math.max(0, st.wallCards - 1));
  const words = verse.text.split(/\s+/);
  const stain: StainPuzzle = {
    kind: 'stain',
    noteText: words.slice(0, st.noteWords).join(' ') + (words.length > st.noteWords ? ' …' : ''),
    before: pos >= 0 ? verse.reveal.slice(0, pos) : verse.reveal,
    after: pos >= 0 ? verse.reveal.slice(pos + 1) : '',
    reveal: verse.reveal,
    wall: rng.shuffle([verse, ...decoys]),
    answer: pos >= 0 ? Number(verse.reveal[pos]) : 0,
  };

  return [count, sequence, cipher, stain];
}

/** Title, icon, question and hint for a puzzle (with {emoji} filled in). */
export function puzzleText(content: EscapeRoomContent, p: Puzzle) {
  const cfg = content[p.kind];
  const fill = (t: string) => (p.kind === 'count' ? t.split('{emoji}').join(p.emoji) : t);
  return { title: cfg.title, icon: cfg.icon, question: fill(cfg.question), hint: fill(cfg.hint) };
}

/** One-line explanation of the answer, for the results screen. */
export function explain(p: Puzzle): string {
  switch (p.kind) {
    case 'count':
      return `${p.answer} × ${p.emoji} in the room`;
    case 'sequence':
      return `${p.numbers.join(', ')}, ${p.next}`;
    case 'cipher':
      return `${p.a} = ${p.aVal}, ${p.b} = ${p.bVal}: ${p.sum} = ${p.answer}`;
    case 'stain':
      return p.reveal;
  }
}
