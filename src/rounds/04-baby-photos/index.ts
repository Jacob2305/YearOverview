import type { RoundDefinition } from '../types';
import { content, type BabyPhotosContent } from './content';
import { lazyWithPreload } from '../../ui/lazy';
import { ResultView } from './ResultView';

export const babyPhotos: RoundDefinition<BabyPhotosContent> = {
  id: 'baby-photos',
  title: content.title,
  instructions: content.instructions,
  content,
  // Downloaded only when needed (and preloaded during the previous results).
  Game: lazyWithPreload(() => import('./Game').then((m) => ({ default: m.Game }))),
  ResultView,
};

export default babyPhotos;
