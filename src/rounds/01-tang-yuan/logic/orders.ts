// Orders: the planned recipe sequence (same seed = same orders for every
// team), pacing, time limits (by difficulty) and tips.
import { makeRng } from '../../../ui/rng';
import type { Cfg, Item, Order, RecipeId } from './types';

const LETTER: Record<RecipeId, string> = { bean: 'b', sesame: 's', double: 'd' };
const RECIPE: Record<string, RecipeId> = { b: 'bean', s: 'sesame', d: 'double' };

/** The planned recipes as a short string, e.g. "bssdbd...". */
export function makePlan(seed: string, length: number, singlesFirst: number, doubleChance: number): string {
  const rng = makeRng(`${seed}:orders`);
  let out = '';
  for (let i = 0; i < length; i++) {
    const double = i >= singlesFirst && rng.next() < doubleChance;
    const single: RecipeId = rng.next() < 0.5 ? 'bean' : 'sesame';
    out += LETTER[double ? 'double' : single];
  }
  return out;
}

export function planRecipe(plan: string, index: number): RecipeId {
  return RECIPE[plan[index % plan.length]] ?? 'bean';
}

const lerp = (a: number, b: number, f: number) => a + (b - a) * Math.max(0, Math.min(1, f));

/** Time until the next order, at kitchen time `at` (speeds up over the round). */
export function orderGap(cfg: Cfg, at: number): number {
  return Math.round(lerp(cfg.gapStartMs, cfg.gapEndMs, at / cfg.endAt));
}

/** How long an order stays open: harder recipes (both fillings) get more time. */
export function orderLife(cfg: Cfg, recipe: RecipeId): number {
  return cfg.lifeMs[recipe];
}

/** How hard a recipe is: the number of fillings (1 or 2). */
export function difficulty(r: RecipeId): number {
  const f = fillingsOf(r);
  return (f.bean ? 1 : 0) + (f.sesame ? 1 : 0);
}

/** Tip for serving `order` at `now`: up to tipMax, less the longer it waited. */
export function tipFor(cfg: Cfg, order: Order, now: number): number {
  const left = (order.until - now) / Math.max(1, order.until - order.at);
  return Math.max(0, Math.min(cfg.tipMax, Math.round(cfg.tipMax * left)));
}

/** Which recipe a set of fillings makes (null = none). */
export function recipeOf(f: { bean?: boolean; sesame?: boolean }): RecipeId | null {
  if (f.bean && f.sesame) return 'double';
  if (f.bean) return 'bean';
  if (f.sesame) return 'sesame';
  return null;
}

export function fillingsOf(r: RecipeId): { bean: boolean; sesame: boolean } {
  return { bean: r !== 'sesame', sesame: r !== 'bean' };
}

/** The open order a dish would fill: the matching one that runs out soonest. */
export function matchOrder(orders: Order[], dish: Item): Order | null {
  const r = recipeOf(dish);
  if (!r) return null;
  let best: Order | null = null;
  for (const o of orders) if (o.recipe === r && (!best || o.until < best.until || (o.until === best.until && o.id < best.id))) best = o;
  return best;
}
