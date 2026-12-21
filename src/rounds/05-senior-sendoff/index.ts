import type { RoundDefinition } from '../types';
import { content, type SeniorSendoffContent } from './content';
import { Game } from './Game';
import { ResultView } from './ResultView';

export const seniorSendoff: RoundDefinition<SeniorSendoffContent> = {
  id: 'senior-sendoff',
  title: content.title,
  instructions: content.instructions,
  content,
  Game,
  ResultView,
};

export default seniorSendoff;
