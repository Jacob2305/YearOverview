import type { RoundDefinition } from '../types';
import { content, type BeachDayContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';

const def: RoundDefinition<BeachDayContent> = {
  id: 'beach-day',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  ResultView,
};

export default def;
