// Everything you might want to tweak for the Escape Room round lives here.
// TODO: theme the room for your youth group (emoji, verse cards, wording).
export const content = {
  title: 'Escape Room 2026',
  instructions: 'Solve the four clue cards to find the 4-digit code and open the lock!',

  lockLabel: 'Youth Room 2026', // printed under the lock
  openText: 'Unlocked! 🎉',
  timeUpText: "Time's up!",
  wrongText: 'Nope!',
  backText: '← Back',
  hintText: '💡 Hint',

  // ---- scoring (4 digits x pointsPerDigit = 100) ----
  pointsPerDigit: 25,
  hintCost: 8, // taking a hint removes this from that digit
  wrongPenalty: 2, // each wrong guess removes this from that digit
  minPerDigit: 5, // a solved digit is always worth at least this
  wrongCooldownSec: 1.2, // keypad is locked briefly after a wrong guess (stops button mashing)

  // ---- Puzzle 1: count the emoji in a messy room ----
  count: {
    title: 'Messy Room',
    icon: '🎒',
    question: 'How many {emoji} are in the room?', // {emoji} is replaced
    hint: 'Go row by row and tap your finger on each {emoji} as you count.',
    // Things lying around. One of them is picked as the thing to count.
    items: [
      { emoji: '🎒', label: 'Backpack' },
      { emoji: '📖', label: 'Bible' },
      { emoji: '🍕', label: 'Pizza' },
      { emoji: '🎸', label: 'Guitar' },
      { emoji: '🧦', label: 'Sock' },
      { emoji: '🏀', label: 'Ball' },
      { emoji: '🎧', label: 'Headphones' },
      { emoji: '🥤', label: 'Drink' },
    ],
    cols: 6,
    rows: 5,
    minTarget: 4, // the answer is between these two (keep within 1..9)
    maxTarget: 9,
    emptyChance: 0.25, // share of the other squares left empty
  },

  // ---- Puzzle 2: what comes next in a number sequence ----
  sequence: {
    title: 'Number Pattern',
    icon: '🔢',
    question: 'What comes next? Enter the LAST digit of the next number.',
    hint: 'Find how much it goes up each time and add that to the last number.',
    shown: 4, // how many numbers are visible before the "?"
    minStart: 1,
    maxStart: 20,
    minStep: 2,
    maxStep: 7,
  },

  // ---- Puzzle 3: emoji code note ----
  cipher: {
    title: 'Code Note',
    icon: '📝',
    question: 'Work out the sum on the note.',
    hint: 'Swap each emoji for its number first, then do the maths left to right.',
    // Pairs of emoji used on the note (one pair is picked).
    pairs: [
      ['🍕', '🎸'],
      ['🍩', '⚽'],
      ['🎮', '📱'],
      ['🌮', '🎤'],
    ],
    // Sums using A and B (the two emoji), whole numbers, + and - only.
    // A version whose result is 0-9 is picked automatically.
    sums: ['A + B', 'A + B - 1', 'A + A - B', 'B - A + 2', 'A + B - A', 'B + B - A', 'A + B + 1 - B'],
    minValue: 1,
    maxValue: 6,
  },

  // ---- Puzzle 4: coffee stain on a verse reference ----
  stain: {
    title: 'Coffee Stain',
    icon: '☕',
    question: 'Oops, coffee! Which digit is under the stain? Find the verse on the wall.',
    hint: 'Match the start of the verse on the note to a verse card on the wall.',
    noteLabel: 'Sticky note',
    wallLabel: 'On the wall',
    // One verse is picked for the note; others show up on the wall as decoys.
    // `reveal` must contain at least one digit (one digit gets hidden).
    verses: [
      { text: 'Thus far the LORD has helped us.', reveal: '1 Samuel 7:12' },
      { text: 'I can do all things through Christ who strengthens me.', reveal: 'Philippians 4:13' },
      { text: 'Be strong and courageous.', reveal: 'Joshua 1:9' },
      { text: 'The LORD is my shepherd; I shall not want.', reveal: 'Psalm 23:1' },
      { text: 'Your word is a lamp to my feet.', reveal: 'Psalm 119:105' },
      { text: 'For I know the plans I have for you.', reveal: 'Jeremiah 29:11' },
    ],
    wallCards: 3, // verse cards on the wall (the right one + decoys)
    noteWords: 4, // how many first words of the verse the note shows
  },

  // Result screen
  resultTitle: 'The code was',
  resultNoSeed: 'Each team got the same code. Answers come from the clue cards on screen.',
};

export type EscapeRoomContent = typeof content;
