// The ONLY file that lists all rounds.
// To remove a round: delete its import line and its name in the list below.
// To turn one off temporarily: set enabled: false in config/game.config.ts.
import type { RoundDefinition } from './types';
import tangYuan from './01-tang-yuan';
import ywc from './02-ywc';
import fnbsDash from './03-fnbs-dash';
import babyPhotos from './04-baby-photos';
import seniorSendoff from './05-senior-sendoff';
import floodedBathroom from './06-flooded-bathroom';
import toronto from './07-toronto';
import beachDay from './08-beach-day';
import volunteerDay from './09-volunteer-day';
import hike from './10-hike';
import escapeRoom from './11-escape-room';
import newFaces from './12-new-faces';

const allRounds: RoundDefinition[] = [
  tangYuan,
  ywc,
  fnbsDash,
  babyPhotos,
  seniorSendoff,
  floodedBathroom,
  toronto,
  beachDay,
  volunteerDay,
  hike,
  escapeRoom,
  newFaces,
];

export const roundRegistry: Record<string, RoundDefinition> = Object.fromEntries(
  allRounds.map((r) => [r.id, r]),
);
