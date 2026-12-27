// Sprouter: nothing to see at all, just empty, inviting path. When anyone
// steps into its trigger circle, a tree bursts out of the ground there after
// delayMs. Anyone inside its circle is launched. Then the tree stays
// until it resets (content.onceResetMs), blocking the way like a wall.
// Beat it: do not go that way (or set it off and jump back).
// The tree grows at (x, y). Params: r (danger circle and how much it blocks),
// h, delayMs, growMs, triggerX/Y/Radius.
import type { TrapType } from './types';
import { clamp01, debugCircle, near, num, treeBox, treeKind } from './geom';

export const sprouter: TrapType = {
  box: (def) => treeBox(def.x, def.y, num(def, 'h', 130)),
  trigger: (def) => ({ x: def.triggerX ?? def.x, y: def.triggerY ?? def.y, r: def.triggerRadius ?? 50 }),
  update(def, env) {
    if (!env.me || env.e == null) return null;
    const t = env.e - num(def, 'delayMs', 120);
    // Only the burst itself hurts; after that it is just in the way.
    return t >= 0 && t <= num(def, 'growMs', 160) + 80 && near(env.me, def.x, def.y, num(def, 'r', 34)) ? 'launch' : null;
  },
  solids: (def, env) => (env.e != null && env.e >= num(def, 'delayMs', 120) ? [{ x: def.x, y: def.y, r: num(def, 'r', 34) }] : []),
  drawGround(g, def, env) {
    if (env.e == null) return;
    const t = env.e - num(def, 'delayMs', 120);
    if (t < 0) return;
    // A ring of thrown-up dirt that stays.
    g.fillStyle = 'rgba(120, 82, 46, 0.55)';
    g.beginPath();
    g.ellipse(def.x, -def.y, num(def, 'r', 34) * 1.1, num(def, 'r', 34) * 0.55, 0, 0, Math.PI * 2);
    g.fill();
  },
  draw(g, def, env, art) {
    if (env.e == null) return;
    const t = env.e - num(def, 'delayMs', 120);
    if (t < 0) return;
    // Shoots up a bit too tall, then settles.
    const p = clamp01(t / num(def, 'growMs', 160));
    const s = p < 1 ? p * 1.15 : 1 + 0.15 * Math.max(0, 1 - (t - num(def, 'growMs', 160)) / 200);
    art.tree(g, def.x, def.y, { h: num(def, 'h', 130) * Math.max(0.05, s), kind: treeKind(def) });
  },
  debug(g, def) {
    debugCircle(g, def.x, def.y, num(def, 'r', 34));
  },
};
