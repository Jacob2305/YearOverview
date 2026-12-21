import type { RoundDefinition } from '../types';
import { content, type YwcContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';

const def: RoundDefinition<YwcContent> = {
  id: 'ywc',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  ResultView,
};

export default def;
