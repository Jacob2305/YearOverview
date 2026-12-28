// Everything you might want to tweak for the Beach Day round lives here.
export const content = {
  title: 'Pack the Cooler!',
  instructions: 'Everyone packs their own cooler! Drag the snacks in so every square is filled. Tap a snack to turn it, or use the Turn and Flip buttons. Done? Tap a teammate at the top to watch their cooler and call out tips.',

  // One cooler per player, all the same size (a different layout each).
  // Every cooler is always solvable: the game cuts the grid into pieces first,
  // then shuffles and turns them (checked by logic.test.ts with a solver).
  cooler: { cols: 5, rows: 4 },

  // How often each piece size is chosen when cutting the grid (size: weight).
  // Mostly 3-4 cell pieces. 1-cell pieces only appear as leftovers.
  pieceSizeWeights: { 2: 1, 3: 5, 4: 5, 5: 2 } as Record<number, number>,
  maxSingleCellPieces: 1, // per cooler; more than this and the layout is re-rolled

  // Piece looks: emoji + color + pattern + outline, so color is never the only cue.
  // pattern: 'stripes' | 'dots' | 'checks' | 'hlines' | 'vlines' | 'solid' | 'grid' | 'diag'
  // outline: 'solid' | 'dashed' | 'dotted' | 'double'
  pieces: [
    { emoji: '🍉', label: 'Watermelon', color: '#ff8fa3', pattern: 'dots', outline: 'solid' },
    { emoji: '🥤', label: 'Soda', color: '#7cc6fe', pattern: 'stripes', outline: 'dashed' },
    { emoji: '🌭', label: 'Hot dog', color: '#ffb35c', pattern: 'hlines', outline: 'solid' },
    { emoji: '🍙', label: 'Rice ball', color: '#e8e2d6', pattern: 'checks', outline: 'double' },
    { emoji: '🧃', label: 'Juice box', color: '#9be564', pattern: 'vlines', outline: 'dotted' },
    { emoji: '🍦', label: 'Ice cream', color: '#ffd6e8', pattern: 'diag', outline: 'dashed' },
    { emoji: '🥪', label: 'Sandwich', color: '#f6d365', pattern: 'grid', outline: 'solid' },
    { emoji: '🍇', label: 'Grapes', color: '#c39bd3', pattern: 'dots', outline: 'double' },
    { emoji: '🧊', label: 'Ice', color: '#bde0fe', pattern: 'solid', outline: 'dashed' },
    { emoji: '🥟', label: 'Dumpling', color: '#f2cc8f', pattern: 'stripes', outline: 'dotted' },
    { emoji: '🍓', label: 'Strawberry', color: '#ff6b6b', pattern: 'checks', outline: 'solid' },
    { emoji: '🍪', label: 'Cookie', color: '#d4a373', pattern: 'hlines', outline: 'double' },
  ],

  // No timer: the round ends when every online teammate has packed their cooler (no skip button; the host can End now).
  // Team score = squares filled in all the team's coolers / all their squares (all packed = 100).

  celebrateSec: 1.6, // how long "Cooler packed!" shows, then your phone switches to a teammate still packing

  // On-screen text
  trayHint: '👆 Tap a snack to turn it!', // on your own cooler (bouncing until your first turn)
  turnBadge: '↻', // corner badge on tray snacks until your first turn
  turnText: '↻ Turn',
  flipText: '⇋ Flip',
  packedText: 'Cooler packed! 🧊',
  you: 'You',
  myCooler: '🧊 My cooler',
  watching: '👀 Watching {name}\'s cooler. Call out tips!', // {name} = the teammate
  watchingDone: '✅ {name} packed it!',
  watchingNotYet: '{name} hasn\'t started yet.',
  doneMine: '✅ Your cooler is packed! Tap a teammate above to watch and help.',
  skippedMine: 'You skipped your cooler. Tap a teammate above to watch and help.',
  waitingTeam: 'Waiting for your team… ({done}/{total} done)',
  allDoneText: 'Every cooler packed! 🏖️',
  resultLine: 'Everyone packed their own cooler!',
};

export type BeachDayContent = typeof content;
