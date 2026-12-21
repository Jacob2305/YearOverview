import type { RoundDefinition } from '../types';
import { content, type BabyPhotosContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';

export const babyPhotos: RoundDefinition<BabyPhotosContent> = {
  id: 'baby-photos',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  ResultView,
};

export default babyPhotos;
