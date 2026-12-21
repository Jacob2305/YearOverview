// Everything you might want to tweak for the Beach Day round lives here.
export const content = {
  title: 'Pack the Cooler!',
  instructions: 'Drag the snacks into the cooler so every square is filled. Tap a snack to turn it.',

  // Coolers to pack, in order. Bigger = harder. Every layout is always solvable
  // (the game cuts the grid into pieces first, then shuffles them).
  levels: [
    { cols: 4, rows: 4 },
    { cols: 5, rows: 4 },
    { cols: 5, rows: 5 },
  ],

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

  celebrateSec: 1.6, // how long "Cooler packed!" shows before the next cooler

  // On-screen text
  levelText: 'Cooler', // "Cooler 2/3"
  trayHint: 'Tap = turn · Drag = pack',
  packedText: 'Cooler packed! 🧊',
  doneText: 'Done!',
  allDoneText: 'Every cooler packed! 🏖️',
  resultLine: 'Every cooler had a perfect fit!',
};

export type BeachDayContent = typeof content;
