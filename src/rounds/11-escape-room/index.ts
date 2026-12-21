import type { RoundDefinition } from '../types';
import { content, type EscapeRoomContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';
import { TeammateView } from './TeammateView';

const def: RoundDefinition<EscapeRoomContent> = {
  id: 'escape-room',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  TeammateView,
  ResultView,
};

export default def;
