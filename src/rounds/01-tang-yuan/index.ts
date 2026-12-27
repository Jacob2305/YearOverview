import type { RoundDefinition } from '../types';
import { content, type TangYuanContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const tangYuan: RoundDefinition<TangYuanContent> = {
  id: 'tang-yuan',
  title: content.title,
  instructions: content.instructions,
  content,
  // The whole team plays at once, each on their own phone, in one shared kitchen.
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev-only test page with bots (/dev/round/tang-yuan). Never loaded in a real game.
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined,
  ResultView,
};

export default tangYuan;
