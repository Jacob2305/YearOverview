// /dev only: bots that tap the shared computer like a (slightly chaotic)
// teammate. Each bot has its own RoundNet, so to the round it is just
// another phone. Mostly helpful taps, some random ones.
import type { RoundNet } from '../types';
import type { AvContent } from './content';
import { isLoud, present } from './logic/pc';
import type { Move, PC } from './logic/types';
import { createPcSync, createTaps } from './sync';

/** A tap that moves the team forward (or null). */
export function helpfulMove(pc: PC): Move | null {
  if (pc.loc === 'desktop') return { type: 'loc', loc: 'browser' };
  if (pc.loc === 'bait') return pc.baitLeaveAt < 0 ? { type: 'leaveBait' } : null;
  if (pc.loc === 'browser') return pc.page === 'join' ? { type: 'join' } : { type: 'page', page: 'join' };
  if (!pc.mic) return { type: 'mic', on: true };
  if (!pc.cam) return { type: 'cam', on: true };
  if (!pc.muteOnEntry) return { type: 'setting', key: 'muteOnEntry', on: true };
  if (pc.canStartVideo) return { type: 'setting', key: 'canStartVideo', on: false };
  const loud = present(pc).find(isLoud);
  if (loud) return loud.mic ? { type: 'pMute', id: loud.id } : { type: 'pStop', id: loud.id };
  return null;
}

/** Any tap at all (some of them unhelpful). */
function randomMove(pc: PC): Move {
  const any: Move[] = pc.loc === 'meeting'
    ? [{ type: 'mic', on: !pc.mic }, { type: 'cam', on: !pc.cam }, { type: 'setting', key: 'canStartVideo', on: Math.random() < 0.5 }, { type: 'leave' }]
    : pc.loc === 'browser'
      ? [{ type: 'page', page: 'weather' }, { type: 'bait' }, { type: 'join' }, { type: 'loc', loc: 'desktop' }]
      : [{ type: 'loc', loc: 'browser' }];
  return any[Math.floor(Math.random() * any.length)];
}

export function startBot(o: { net: RoundNet; content: AvContent; seed: string; clock: () => number; helpful: number }) {
  const sync = createPcSync({ net: o.net, content: o.content, seed: o.seed, teamSize: () => o.net.teammates.length, clock: o.clock });
  sync.ensure();
  const taps = createTaps(o.net, () => {});
  let next = o.clock() + 1000 + Math.random() * 1500;
  const timer = setInterval(() => {
    const now = o.clock();
    if (now < next) return;
    next = now + 900 + Math.random() * 1800;
    const pc = sync.view(now);
    if (!pc || now < 0 || pc.fin >= 0) return;
    const move = Math.random() < o.helpful ? helpfulMove(pc) : randomMove(pc);
    if (!move || (move.type === 'leave' && Math.random() < 0.7)) return; // leaving is rare
    taps.send(0.1 + Math.random() * 0.8, 0.2 + Math.random() * 0.7);
    sync.act(move);
  }, 150);
  return () => { clearInterval(timer); taps.dispose(); sync.dispose(); };
}
