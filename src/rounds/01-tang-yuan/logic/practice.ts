// The practice kitchen (each phone alone, before the real kitchen opens).
import type { TangYuanContent } from '../content';

/** The practice kitchen's content: its own small map, quick cooking, one order that waits. */
export function practiceContent(c: TangYuanContent): TangYuanContent {
  const p = c.practice;
  const never = 1e9;
  const life = p.orderLifeMs;
  return {
    ...c,
    map: p.map, spawns: p.spawns, overflowSpot: p.overflowSpot, cookMs: p.cookMs, readyMs: p.readyMs, dirtyReturnMs: p.dirtyReturnMs,
    orders: { ...c.orders, gapStartMs: never, gapEndMs: never, lifeMs: { bean: life, sesame: life, double: life } },
  };
}
