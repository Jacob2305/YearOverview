import type { RoundDefinition } from '../types';
import { content, type HikeContent } from './content';
import { Game } from './Game';
import { TeammateView } from './TeammateView';
import { ResultView } from './ResultView';

export const hike: RoundDefinition<HikeContent> = {
  id: 'hike',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  TeammateView,
  ResultView,
};

export default hike;
