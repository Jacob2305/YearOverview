import type { RoundDefinition } from '../types';
import { content, type TorontoContent } from './content';
import { Game } from './Game';
import { TeammateView } from './TeammateView';
import { ResultView } from './ResultView';

const def: RoundDefinition<TorontoContent> = {
  id: 'toronto',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  TeammateView,
  ResultView,
};

export default def;
