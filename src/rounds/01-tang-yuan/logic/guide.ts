// The practice kitchen's guide: from the kitchen and what I hold, what is
// the next step and which tile should the arrow point at? Pure, no React.
//
// The steps always go in this order:
//   0 Knead    take dough → put it on the kneading board → knead (leave it there)
//   1 Filling  hands empty: take sesame (or red beans → cutting board → mash →
//              take the mashed bean) and put it on the kneaded dough
//   2 Cook     take the filled dough, put it in the cooker
//   3 Serve    grab a plate, take it out of the cooker with the plate, serve it
//   4 Wash     wait for the dirty plate, take it, put it in the sink, wash it
import { mapOf, potStage } from './kitchen';
import { fillingsOf } from './orders';
import type { Item, Kitchen, RecipeId, TileKey } from './types';
import type { TileType } from './map';

export type GuideStep =
  | 'dough' | 'pickUp' | 'toBoard' | 'knead' | 'putDown'
  | 'sesame' | 'addSesame' | 'beans' | 'pickUpBeans' | 'toCutting' | 'mash' | 'takeMashed' | 'addBean'
  | 'takeFood' | 'cook'
  | 'plate' | 'wait' | 'takeOut' | 'serve'
  | 'trash' | 'plateBack'
  | 'waitDirty' | 'takeDirty' | 'toSink' | 'wash'
  | 'done';

export interface Guide {
  step: GuideStep;
  stage: 0 | 1 | 2 | 3 | 4 | 5; // 5 = done
  tile: TileKey | null; // where the arrow points
  work?: boolean; // use the work button (Knead / Mash / Wash) instead of ✋
}

const STAGE: Record<GuideStep, Guide['stage']> = {
  dough: 0, pickUp: 0, toBoard: 0, knead: 0,
  putDown: 1, sesame: 1, addSesame: 1, beans: 1, pickUpBeans: 1, toCutting: 1, mash: 1, takeMashed: 1, addBean: 1,
  takeFood: 2, cook: 2,
  plate: 3, wait: 3, takeOut: 3, serve: 3, trash: 3, plateBack: 3,
  waitDirty: 4, takeDirty: 4, toSink: 4, wash: 4, done: 5,
};

export function nextStep(s: Kitchen, me: string, recipe: RecipeId): Guide {
  const m = mapOf(s);
  const first = (t: TileType) => m.all(t).find((k) => m.reachable(k)) ?? null;
  const freeOf = (t: TileType) => m.all(t).find((k) => m.reachable(k) && !s.tiles[k]) ?? null;
  const g = (step: GuideStep, tile: TileKey | null, work = false): Guide => ({ step, stage: STAGE[step], tile, ...(work ? { work } : {}) });
  const want = fillingsOf(recipe);
  const wrong = (it: Item) => (!!it.bean && !want.bean) || (!!it.sesame && !want.sesame);
  const complete = (it: Item) => (!want.bean || !!it.bean) && (!want.sesame || !!it.sesame);
  const tileWith = (f: (it: Item) => boolean) => Object.keys(s.tiles).find((k) => f(s.tiles[k])) ?? null;
  const kneadedSpot = tileWith((it) => it.k === 'dough' && !!it.done);
  const potKey = Object.keys(s.pots)[0];

  if (s.washed >= 1) return g('done', null);
  const H = s.held[me];
  if (s.served >= 1) {
    // Served: now wash the plate that comes back.
    if (H) return H.k === 'dirty' ? g('toSink', freeOf('W') ?? first('W')) : H.k === 'plate' ? g('plateBack', first('L')) : g('trash', first('X'));
    const inSink = tileWith((it) => it.k === 'dirty');
    if (inSink) return g('wash', inSink, true);
    return s.dirty > 0 ? g('takeDirty', first('R')) : g('waitDirty', first('R'));
  }
  if (H) {
    if (H.k === 'dish') return H.spoiled || wrong(H) || (!H.bean && !H.sesame) ? g('trash', first('X')) : g('serve', first('O'));
    if (H.k === 'plate') {
      if (!potKey) return g('plateBack', first('L'));
      return potStage(s.cfg, s.pots[potKey], s.t).stage === 'cooking' ? g('wait', potKey) : g('takeOut', potKey);
    }
    if (H.k === 'dough') {
      if (!H.done) return g('toBoard', freeOf('K') ?? first('K'));
      if (wrong(H)) return g('trash', first('X'));
      if (!complete(H)) return g('putDown', freeOf('C'));
      return g('cook', first('P'));
    }
    if (H.k === 'beans' && !H.done) return want.bean ? g('toCutting', freeOf('M') ?? first('M')) : g('trash', first('X'));
    // Holding a filling: put it on kneaded dough that needs it, else throw it away.
    const fill = H.k === 'beans' ? 'bean' : 'sesame';
    const spot = tileWith((t) => t.k === 'dough' && !!t.done && !t[fill] && want[fill]);
    return spot ? g(fill === 'bean' ? 'addBean' : 'addSesame', spot) : g('trash', first('X'));
  }

  // Empty hands.
  if (potKey) return g('plate', first('L'));
  const raw = tileWith((it) => it.k === 'dough' && !it.done);
  if (raw) return m.type(raw) === 'K' ? g('knead', raw, true) : g('pickUp', raw);
  if (!kneadedSpot) return g('dough', first('D'));
  const dough = s.tiles[kneadedSpot];
  if (complete(dough)) return g('takeFood', kneadedSpot);
  if (want.sesame && !dough.sesame) return g('sesame', first('S'));
  // Red bean: raw beans on a cutting board → mash; mashed beans lying around → take them.
  const mashed = tileWith((it) => it.k === 'beans' && !!it.done);
  if (mashed) return g('takeMashed', mashed);
  const rawBeans = tileWith((it) => it.k === 'beans' && !it.done);
  if (rawBeans) return m.type(rawBeans) === 'M' ? g('mash', rawBeans, true) : g('pickUpBeans', rawBeans);
  return g('beans', first('B'));
}
