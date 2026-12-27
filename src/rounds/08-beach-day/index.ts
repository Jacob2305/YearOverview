import type { RoundDefinition } from '../types';
import { content, type BeachDayContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

const def: RoundDefinition<BeachDayContent> = {
  id: 'beach-day',
  title: content.title,
  instructions: content.instructions,
  content,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  ResultView,
  // Every player packs their own cooler on their own phone (and can watch teammates').
  everyonePlays: true,
  Lab: import.meta.env.DEV ? lazyWithPreload(() => import('./Lab').then((m) => ({ default: m.Lab }))) : undefined, // dev only: bots
};

export default def;
