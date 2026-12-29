import { describe, expect, it } from 'vitest';
import { content as c } from '../content';
import { checkWord, judgeName, matchName } from './answers';
import { arrowMove, canMove, cellIndex, distancesFrom, hintAngle, makeMaze, nextStepToward, openCount, sameCell, slideNext, slidePath, step, type Dir, type Maze } from './maze';
import {
  addFound, advance, bestPos, deliver, hintShows, newState, passTurn, readState, skipSenior, resultOf, scoreOf, steererFor, type TeamState,
} from './round';

const p1 = c.part1.answers;
const p3 = c.part3.answers;

describe('answer matching', () => {
  it('accepts names in any case and spacing, Tim or Timothy', () => {
    expect(matchName('mahlah', p1, c.typoMinLength)).toBe('mahlah');
    expect(matchName('  ELIJAH ', p1, c.typoMinLength)).toBe('elijah');
    expect(matchName('Tim', p1, c.typoMinLength)).toBe('timothy');
    expect(matchName('timothy', p1, c.typoMinLength)).toBe('timothy');
    expect(matchName('Aidan!', p1, c.typoMinLength)).toBe('aidan');
    expect(matchName('cissy', p3, c.typoMinLength)).toBe('cissy');
    expect(matchName('JIN', p3, c.typoMinLength)).toBe('jin');
  });
  it('allows one typo in long names only', () => {
    expect(matchName('Aiden', p1, c.typoMinLength)).toBe('aidan');
    expect(matchName('Mahla', p1, c.typoMinLength)).toBe('mahlah');
    expect(matchName('Tom', p1, c.typoMinLength)).toBeNull();
    expect(matchName('Jim', p3, c.typoMinLength)).toBeNull();
    expect(matchName('Ezra', p1, c.typoMinLength)).toBeNull();
  });
  it('judges new, already found, wrong and empty', () => {
    expect(judgeName('tim', p1, [], 5)).toEqual({ kind: 'new', id: 'timothy' });
    expect(judgeName('Timothy', p1, ['timothy'], 5)).toEqual({ kind: 'already', id: 'timothy' });
    expect(judgeName('Helen', p1, [], 5)).toEqual({ kind: 'wrong' });
    expect(judgeName('  ', p1, [], 5)).toEqual({ kind: 'empty' });
  });
  it('checks words', () => {
    for (const w of ['TEAM', 'MEAT', 'META', 'TAME', 'MATE']) expect(checkWord(w, c.part2.words, [])).toBe('new');
    expect(checkWord('team', c.part2.words, ['TEAM'])).toBe('already');
    expect(checkWord('ETAM', c.part2.words, [])).toBe('wrong');
  });
});

describe('maze', () => {
  const s = c.maze;
  it('is the same for the same seed', () => {
    expect(makeMaze('a', s, 5)).toEqual(makeMaze('a', s, 5));
    expect(makeMaze('a', s, 5).open).not.toEqual(makeMaze('b', s, 5).open);
  });
  it('every cell and every college can be reached, for many seeds', () => {
    for (let i = 0; i < 200; i++) {
      const m = makeMaze(`seed-${i}`, s, s.seniors.length);
      const dist = distancesFrom(m, m.start);
      expect(dist.every((d) => d >= 0)).toBe(true);
      expect(m.goals).toHaveLength(s.seniors.length);
      for (const g of m.goals) {
        expect(g.x >= 0 && g.y >= 0 && g.x < m.cols && g.y < m.rows).toBe(true);
        expect(sameCell(g, m.start)).toBe(false);
        expect(dist[cellIndex(m, g)]).toBeGreaterThan(4); // not right next to the start
      }
      const keys = new Set(m.goals.map((g) => `${g.x},${g.y}`));
      expect(keys.size).toBe(m.goals.length); // each college on its own cell
    }
  });
  it('walls match on both sides and never open to the outside', () => {
    const m = makeMaze('walls', s, 5);
    for (let y = 0; y < m.rows; y++) for (let x = 0; x < m.cols; x++) {
      for (const d of [0, 1, 2, 3] as const) {
        if (!canMove(m, { x, y }, d)) continue;
        const n = step({ x, y }, d);
        expect(n.x >= 0 && n.y >= 0 && n.x < m.cols && n.y < m.rows).toBe(true);
        expect(canMove(m, n, ((d + 2) % 4) as 0 | 1 | 2 | 3)).toBe(true);
      }
    }
  });
  it('following nextStepToward reaches every college', () => {
    const m = makeMaze('walk', s, 5);
    for (const g of m.goals) {
      let at = m.start;
      for (let i = 0; i < 1000 && !sameCell(at, g); i++) at = step(at, nextStepToward(m, at, g)!);
      expect(sameCell(at, g)).toBe(true);
    }
  });
});

// A small hand-made maze (4 x 3):
//   (0,0)-(1,0)-(2,0)-(3,0)     (1,0) is a junction, (3,0) a corner
//           |           |
//         (1,1)       (3,1)
//           |           |
//         (1,2)  (2,2)-(3,2)    (1,2) and (2,2) are dead ends
function smallMaze(): Maze {
  const m: Maze = { cols: 4, rows: 3, open: new Array(12).fill(0), start: { x: 0, y: 0 }, goals: [] };
  const carve = (x: number, y: number, d: Dir) => {
    m.open[y * 4 + x] |= 1 << d;
    const n = step({ x, y }, d);
    m.open[n.y * 4 + n.x] |= 1 << ((d + 2) % 4);
  };
  carve(0, 0, 1); carve(1, 0, 1); carve(2, 0, 1);
  carve(3, 0, 2); carve(3, 1, 2); carve(3, 2, 3);
  carve(1, 0, 2); carve(1, 1, 2);
  return m;
}
const at = (x: number, y: number) => ({ x, y });

describe('moving in the maze', () => {
  const m = smallMaze();
  it('a swipe slides until a junction, a corner or a dead end', () => {
    expect(openCount(m, at(1, 0))).toBe(3);
    expect(slidePath(m, at(0, 0), 1, [])).toEqual([at(1, 0)]); // stops at the junction
    expect(slidePath(m, at(1, 0), 1, [])).toEqual([at(2, 0), at(3, 0)]); // stops at the corner
    expect(slidePath(m, at(3, 0), 2, [])).toEqual([at(3, 1), at(3, 2)]); // corner again
    expect(slidePath(m, at(3, 2), 3, [])).toEqual([at(2, 2)]); // dead end
    expect(slidePath(m, at(1, 0), 2, [])).toEqual([at(1, 1), at(1, 2)]); // dead end
  });
  it('with roundCorners on, a swipe follows corners until a junction or dead end', () => {
    expect(slidePath(m, at(1, 0), 1, [], true)).toEqual([at(2, 0), at(3, 0), at(3, 1), at(3, 2), at(2, 2)]);
    expect(slidePath(m, at(1, 0), 1, [at(3, 1)], true)).toEqual([at(2, 0), at(3, 0), at(3, 1)]); // a college still stops it
  });
  it('a swipe into a wall does nothing', () => {
    expect(slidePath(m, at(0, 0), 2, [])).toEqual([]);
    expect(slidePath(m, at(0, 0), 0, [])).toEqual([]);
  });
  it('a swipe stops on a college', () => {
    expect(slidePath(m, at(1, 0), 1, [at(2, 0)])).toEqual([at(2, 0)]);
    expect(slideNext(m, at(2, 0), 1, 3, [at(2, 0)])).toEqual({ dir: null, queued: null });
  });
  it('a new swipe turns at the next cell where it is possible', () => {
    // Going right at (2,0), swiped down: no way down here, keep going and remember it.
    expect(slideNext(m, at(2, 0), 1, 2, [])).toEqual({ dir: 1, queued: 2 });
    // At the corner (3,0) down is open: turn.
    expect(slideNext(m, at(3, 0), 1, 2, [])).toEqual({ dir: 2, queued: null });
    // Swiping back the other way turns round at once.
    expect(slideNext(m, at(2, 0), 1, 3, [])).toEqual({ dir: 3, queued: null });
  });
  it('arrows move exactly one cell, walls block', () => {
    expect(arrowMove(m, at(0, 0), 1)).toEqual(at(1, 0));
    expect(arrowMove(m, at(1, 0), 1)).toEqual(at(2, 0)); // one cell, not to the corner
    expect(arrowMove(m, at(0, 0), 2)).toBeNull();
    expect(arrowMove(m, at(0, 0), 3)).toBeNull(); // the outside edge
    expect(arrowMove(m, at(2, 0), 2)).toBeNull();
  });
  it('slides in a real maze never pass a wall and end on a stop', () => {
    const big = makeMaze('slide', c.maze, 5);
    for (let y = 0; y < big.rows; y++) for (let x = 0; x < big.cols; x++) {
      for (const d of [0, 1, 2, 3] as Dir[]) {
        let prev = at(x, y);
        const path = slidePath(big, prev, d, big.goals);
        for (const p of path) {
          expect(Math.abs(p.x - prev.x) + Math.abs(p.y - prev.y)).toBe(1);
          prev = p;
        }
        if (path.length) {
          const end = path[path.length - 1];
          const onGoal = big.goals.some((g) => sameCell(g, end));
          expect(onGoal || openCount(big, end) !== 2 || !canMove(big, end, d)).toBe(true);
        }
      }
    }
  });
});

describe('turns', () => {
  const players = [
    { id: 'c', name: 'Cy', connected: true },
    { id: 'a', name: 'Amy', connected: true },
    { id: 'b', name: 'Ben', connected: true },
  ];
  it('rotates in id order', () => {
    expect([0, 1, 2, 3].map((t) => steererFor(t, players)?.id)).toEqual(['a', 'b', 'c', 'a']);
  });
  it('skips offline players', () => {
    const off = players.map((p) => (p.id === 'b' ? { ...p, connected: false } : p));
    expect(steererFor(1, off)?.id).toBe('c');
    expect(steererFor(0, off)?.id).toBe('a');
    expect(steererFor(0, players.map((p) => ({ ...p, connected: false })))).toBeNull();
  });
  it('a team of one steers every turn', () => {
    expect(steererFor(7, [{ id: 'z', name: 'Zed', connected: true }])?.id).toBe('z');
  });
  it('bestPos takes the report with the most steps for this senior', () => {
    const start = { x: 1, y: 1 };
    expect(bestPos(0, [], start)).toEqual({ s: 0, n: 0, x: 1, y: 1 });
    expect(bestPos(1, [{ s: 1, n: 3, x: 2, y: 1 }, { s: 1, n: 9, x: 5, y: 5 }, { s: 0, n: 99, x: 0, y: 0 }, null], start))
      .toEqual({ s: 1, n: 9, x: 5, y: 5 });
  });
});

describe('progress and scoring', () => {
  const playAll = () => {
    let st: TeamState = newState();
    for (const a of p1) st = addFound(c, st, 1, a.id, 'Amy', 1000)!;
    expect(st.part).toBe(2);
    for (const w of c.part2.words) st = addFound(c, st, 2, w, 'Ben', 2000)!;
    expect(st.part).toBe(3);
    for (const a of p3) st = addFound(c, st, 3, a.id, 'Cy', 3000)!;
    expect(st.part).toBe(4);
    return st;
  };
  it('points add up to 100 (no time bonus)', () => {
    const p = c.points;
    expect(p.part1 + p.part2 + p.part3 + p.maze).toBe(100);
  });
  it('starts at 0 and a full game scores 100 however long it took', () => {
    expect(scoreOf(c, newState())).toBe(0);
    let st = playAll();
    expect(scoreOf(c, st)).toBe(c.points.part1 + c.points.part2 + c.points.part3);
    for (let i = 0; i < c.maze.seniors.length; i++) st = deliver(c, st, i, 'Amy', 5000 + i)!;
    expect(st.part).toBe(5);
    expect(scoreOf(c, st)).toBe(100);
    expect(resultOf(c, st, 1_000_000).score).toBe(100);
  });
  it('ignores duplicates and answers for another part', () => {
    const st = addFound(c, newState(), 1, 'aidan', 'Amy', 0)!;
    expect(addFound(c, st, 1, 'aidan', 'Ben', 0)).toBeUndefined();
    expect(addFound(c, st, 3, 'jin', 'Ben', 0)).toBeUndefined();
  });
  it('showing the answers moves on without points', () => {
    const st = advance(newState(), 1, 5000, true)!;
    expect(st.part).toBe(2);
    expect(st.revealed).toEqual([1]);
    expect(advance(st, 1, 6000, true)).toBeUndefined(); // already moved on
    expect(scoreOf(c, st)).toBe(0);
  });
  it('passing a turn keeps the senior; delivering moves to the next', () => {
    const st = playAll();
    const passed = passTurn(st, 0, 50_000)!;
    expect(passed.turn).toBe(1);
    expect(passed.senior).toBe(0);
    expect(passTurn(passed, 0, 51_000)).toBeUndefined(); // somebody already passed it
    const d = deliver(c, passed, 0, 'Ben', 60_000)!;
    expect([d.turn, d.senior, d.delivered.length]).toEqual([2, 1, 1]);
    expect(deliver(c, d, 0, 'Ben', 61_000)).toBeUndefined();
  });
  it('one player per senior: delivering hands the next senior to the next player', () => {
    const team = [{ id: 'a', name: 'Amy', connected: true }, { id: 'b', name: 'Ben', connected: true }];
    let st = playAll();
    expect(steererFor(st.turn, team)?.id).toBe('a');
    st = deliver(c, st, 0, 'Amy', 999_999)!; // however long it took
    expect([st.senior, steererFor(st.turn, team)?.id]).toEqual([1, 'b']);
    st = deliver(c, st, 1, 'Ben', 1_000_000)!;
    expect([st.senior, steererFor(st.turn, team)?.id]).toEqual([2, 'a']);
  });
  it('arrow helper: shows hintAfterMs after the senior started, resets for the next senior, not on a pass', () => {
    expect(c.maze.hintAfterMs).toBe(40_000);
    const st = playAll(); // maze started at some time
    const t0 = st.seniorAt;
    expect(hintShows(st, t0 + 39_999, c.maze.hintAfterMs)).toBe(false);
    expect(hintShows(st, t0 + 40_000, c.maze.hintAfterMs)).toBe(true);
    const passed = passTurn(st, st.turn, t0 + 45_000)!;
    expect(hintShows(passed, t0 + 45_000, c.maze.hintAfterMs)).toBe(true); // same senior: still shown
    const next = deliver(c, passed, 0, 'Ben', t0 + 50_000)!;
    expect(hintShows(next, t0 + 50_000, c.maze.hintAfterMs)).toBe(false); // next senior: from 0 again
    expect(hintShows(next, t0 + 89_999, c.maze.hintAfterMs)).toBe(false);
    expect(hintShows(next, t0 + 90_000, c.maze.hintAfterMs)).toBe(true);
    expect(hintShows({ ...next, part: 3 }, t0 + 999_999, c.maze.hintAfterMs)).toBe(false); // only in the maze
  });
  it('the leader can skip seniors: no points for them, and the last skip ends the maze', () => {
    let st = { ...newState(), part: 4 as const };
    let next = skipSenior(c, st, 0, 10)!;
    expect(next).toMatchObject({ part: 4, senior: 1, turn: 1, delivered: [] });
    expect(skipSenior(c, next, 0, 11)).toBeUndefined(); // a second tap for the same senior does nothing
    for (let i = 1; i < c.maze.seniors.length; i++) next = skipSenior(c, next, i, 10 + i)!;
    expect(next.part).toBe(5);
    expect(scoreOf(c, next)).toBe(0);
  });
  it('arrow helper direction: compass straight at the college, or along the path', () => {
    const m = makeMaze('hint-test', c.maze, c.maze.seniors.length);
    const at = { x: 5, y: 5 };
    expect(hintAngle(m, at, { x: 5, y: 1 }, false)).toBe(0); // up
    expect(hintAngle(m, at, { x: 9, y: 5 }, false)).toBe(90); // right
    expect(hintAngle(m, at, { x: 5, y: 9 }, false)).toBe(180); // down
    expect(hintAngle(m, at, { x: 1, y: 5 }, false)).toBe(270); // left
    expect(hintAngle(m, at, { x: 8, y: 2 }, false)).toBe(45);
    expect(hintAngle(m, at, at, false)).toBeNull(); // already there
    const goal = m.goals[0];
    const d = nextStepToward(m, m.start, goal)!;
    expect(hintAngle(m, m.start, goal, true)).toBe(d * 90);
    expect(canMove(m, m.start, d)).toBe(true); // the path arrow never points into a wall
  });
  it('no turn clock in the maze, no auto move-on in the questions', () => {
    expect(c.maze).not.toHaveProperty('turnMs');
    expect(c).not.toHaveProperty('partTimes');
    expect(c.revealAfterMs).toHaveLength(3);
  });
  it('partial result at time up (host pressed End now)', () => {
    let st = addFound(c, newState(), 1, 'aidan', 'Amy', 0)!;
    st = addFound(c, st, 1, 'mahlah', 'Amy', 0)!;
    const r = resultOf(c, st, 300_000);
    expect(r.score).toBe(Math.round(c.points.part1 / 2));
    expect(r.stats).toMatchObject({ names: 2, words: 0, delivered: 0, secs: 300 });
  });
  it('readState fills in what Firebase drops (empty arrays)', () => {
    const st = readState({ part: 2, partAt: 5, found: { 0: [{ id: 'aidan', by: 'A' }] } });
    expect(st.found).toEqual([[{ id: 'aidan', by: 'A' }], [], []]);
    expect(st.delivered).toEqual([]);
    expect(readState(null)).toEqual(newState());
  });
});
