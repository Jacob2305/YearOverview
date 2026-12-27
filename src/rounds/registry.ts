// The ONLY file that lists all rounds.
// To remove a round: delete its import line and its name in the list below.
// To turn one off temporarily: set enabled: false in config/game.config.ts.
import type { RoundDefinition } from './types';
import tangYuan from './01-tang-yuan';
import ywc from './02-ywc';
import babyPhotos from './04-baby-photos';
import seniorSendoff from './05-senior-sendoff';
import toronto from './07-toronto';
import beachDay from './08-beach-day';
import volunteerDay from './09-volunteer-day';
import hike from './10-hike';
import avSetup from './11-av-setup';
import newFaces from './12-new-faces';
import bibleKrillion from './13-bible-krillion';
import babies from './14-babies';
import newcomers from './15-newcomers';
import secretAngel from './16-secret-angel';
import newGoer from './17-new-goer';

const allRounds: RoundDefinition[] = [
  tangYuan,
  newFaces,
  ywc,
  babyPhotos,
  seniorSendoff,
  toronto,
  beachDay,
  newcomers,
  volunteerDay,
  hike,
  avSetup,
  bibleKrillion,
  babies,
  secretAngel,
  newGoer,
];

export const roundRegistry: Record<string, RoundDefinition> = Object.fromEntries(
  allRounds.map((r) => [r.id, r]),
);
