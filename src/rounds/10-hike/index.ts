import type { RoundDefinition } from '../types';
import { content, type HikeContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';

export const hike: RoundDefinition<HikeContent> = {
  id: 'hike',
  title: content.title,
  instructions: content.instructions,
  content,
  // Every player of the team plays at once (each phone gets `net`).
  everyonePlays: true,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  // Dev test page with bots, lag and cheats: /dev/round/hike
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined, // dev only
};

export default hike;
