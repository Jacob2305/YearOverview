import { describe, expect, it } from 'vitest';
import { content } from './content';
import { everyoneDone, flipOnce, makeCooler, piecesFrom, rotated, solve, turnOnce, teamResult, teamRows, toRecord, recordKey, type Cell } from './logic';

const SIZES = [
  { cols: 4, rows: 4 },
  { cols: 5, rows: 4 },
  { cols: 5, rows: 5 },
  { cols: 6, rows: 5 },
];

describe('every cooler can be packed', () => {
  for (const size of SIZES) {
    it(`${size.cols}x${size.rows}: 1500 coolers, each checked by an independent solver`, () => {
      const rules = { ...content, cooler: size };
      for (let i = 0; i < 1500; i++) {
        const pieces = makeCooler(rules, `seed${i}`, `player${i % 7}`);
        const cells = pieces.reduce((a, p) => a + p.base.length, 0);
        expect(cells).toBe(size.cols * size.rows); // exactly the right number of squares
        for (const p of pieces) expect(p.base.length).toBeGreaterThanOrEqual(1);
        for (const p of pieces) expect(p.base.length).toBeLessThanOrEqual(5);
        // The solver starts from the shapes as dealt (turned at random), not from the cut.
        const shapes: Cell[][] = pieces.map((p) => rotated(p.base, p.rot));
        expect(solve(size.rows, size.cols, shapes), `seed${i}`).not.toBeNull();
      }
    });
  }

  it('the game\'s own cooler size is solvable too', () => {
    for (let i = 0; i < 500; i++) {
      const pieces = makeCooler(content, `g${i}`, 'uid-abc');
      expect(solve(content.cooler.rows, content.cooler.cols, pieces.map((p) => rotated(p.base, p.rot)))).not.toBeNull();
    }
  });

  it('the solver says no when it is impossible', () => {
    // 2x2 cooler with two L-trominoes: 6 squares, too many
    expect(solve(2, 2, [[[0, 0], [1, 0], [1, 1]], [[0, 0], [0, 1], [1, 1]]])).toBeNull();
    // 2x3 cooler: two S-shapes need a flip to tile... an S and a Z do, two S do not
    const s: Cell[] = [[0, 1], [0, 2], [1, 0], [1, 1]];
    expect(solve(2, 4, [s, s])).toBeNull();
  });

  it('same seed + player = same cooler on every phone; different players get different coolers', () => {
    const a = makeCooler(content, 's', 'p1');
    expect(makeCooler(content, 's', 'p1')).toEqual(a);
    expect(makeCooler(content, 's', 'p2')).not.toEqual(a);
  });
});

describe('turning and flipping', () => {
  const key = (cells: Cell[]) => cells.map(([r, c]) => `${r},${c}`).sort().join(' ');
  const mirror = (cells: Cell[]) => { const w = Math.max(...cells.map((x) => x[1])); return cells.map(([r, c]) => [r, w - c] as Cell); };
  const L: Cell[] = [[0, 0], [1, 0], [2, 0], [2, 1]];

  it('flip mirrors the shape as it looks now, from every orientation', () => {
    for (let rot = 0; rot < 8; rot++) {
      expect(key(rotated(L, flipOnce(rot)))).toBe(key(mirror(rotated(L, rot))));
      expect(flipOnce(flipOnce(rot))).toBe(rot);
    }
  });

  it('turn keeps the flip, and four turns come back', () => {
    for (let rot = 0; rot < 8; rot++) {
      expect(turnOnce(rot) >= 4).toBe(rot >= 4);
      expect(turnOnce(turnOnce(turnOnce(turnOnce(rot))))).toBe(rot);
    }
    const all = new Set(Array.from({ length: 8 }, (_, r) => key(rotated(L, r))));
    expect(all.size).toBe(8); // an L has 8 different looks
  });
});

describe('team progress', () => {
  const total = content.cooler.cols * content.cooler.rows;
  const mates = [
    { id: 'a', name: 'Amy', connected: true },
    { id: 'b', name: 'Ben', connected: true },
    { id: 'c', name: 'Cal', connected: false },
  ];

  it('a teammate\'s record draws their cooler as they have it', () => {
    const base = makeCooler(content, 's', 'a');
    const moved = base.map((p, i) => (i === 0 ? { ...p, rot: 2, at: { r: 0, c: 0 } } : p));
    const rec = toRecord('Amy', moved, 0, total);
    expect(piecesFrom(base, rec)[0]).toMatchObject({ rot: 2, at: { r: 0, c: 0 } });
    expect(rec.f).toBe(base[0].base.length);
  });

  it('done when every online teammate packed or skipped; offline players without a cooler do not count', () => {
    const shared: Record<string, unknown> = {
      [recordKey('a')]: { n: 'Amy', s: [], d: 1, f: total, t: total },
      [recordKey('b')]: { n: 'Ben', s: [], d: 0, f: 5, t: total },
    };
    let rows = teamRows(shared, mates);
    expect(rows.map((r) => r.id)).toEqual(['a', 'b']);
    expect(everyoneDone(rows)).toBe(false);
    shared[recordKey('b')] = { n: 'Ben', s: [], d: 2, f: 10, t: total };
    rows = teamRows(shared, mates);
    expect(everyoneDone(rows)).toBe(true);
    expect(teamResult(rows, total)).toMatchObject({ score: Math.round((100 * (total + 10)) / (2 * total)), detail: '1 of 2 coolers packed' });
  });
});
