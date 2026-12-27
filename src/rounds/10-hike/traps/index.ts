// Every trap type, by the `type` name used in content.ts.
// Adding a trap type = one new file in this folder + one line here.
import type { TrapType } from './types';
import { decoy } from './decoy';
import { slammer } from './slammer';
import { sprouter } from './sprouter';
import { fallingTree } from './fallingTree';
import { swinger } from './swinger';
import { shooter } from './shooter';
import { roller } from './roller';
import { gate } from './gate';
import { roots } from './roots';
import { pit } from './pit';
import { closer } from './closer';
import { dominoes } from './dominoes';
import { logBridge } from './logBridge';
import { wanderer } from './wanderer';
import { fakeRestStop } from './fakeRestStop';
import { fakeSummit } from './fakeSummit';
import { skyfall } from './skyfall';
import { pistol } from './pistol';
import { cannon } from './cannon';
import { pancake } from './pancake';

export const trapTypes: Record<string, TrapType> = {
  decoy,
  slammer,
  sprouter,
  fallingTree,
  swinger,
  shooter,
  roller,
  gate,
  roots,
  pit,
  closer,
  dominoes,
  logBridge,
  wanderer,
  fakeRestStop,
  fakeSummit,
  skyfall,
  pistol,
  cannon,
  pancake,
};
