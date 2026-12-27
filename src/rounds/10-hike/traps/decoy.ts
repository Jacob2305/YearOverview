// Decoy: just a tree. It does nothing at all, ever. It looks exactly like
// every trap tree, so it keeps everyone guessing. Its trunk blocks you.
// The tree stands at (x, y). Params: h.
import type { TrapType } from './types';
import { num, treeBox, treeKind, trunk } from './geom';

export const decoy: TrapType = {
  box: (def) => treeBox(def.x, def.y, num(def, 'h', 130)),
  trigger: () => ({ x: 0, y: 0, r: 0 }),
  solids: (def) => [trunk(def.x, def.y)],
  draw(g, def, _env, art) {
    art.tree(g, def.x, def.y, { h: num(def, 'h', 130), kind: treeKind(def) });
  },
};
