// Everything you might want to tweak for the Toronto Charades round lives here.

export type Category = 'toronto' | 'bus' | 'bible';

export const content = {
  title: 'Toronto Charades',
  instructions: 'Act out the clue with no words! Tap ✓ when your team guesses it, or Skip to move on.',

  // Category labels + emoji (emoji shown so we never rely on color alone).
  categories: {
    toronto: { emoji: '🏙️', label: 'Toronto' },
    bus: { emoji: '🚌', label: 'Bus ride' },
    bible: { emoji: '📖', label: 'Bible' },
  } as Record<Category, { emoji: string; label: string }>,

  // TODO: add trip-specific clues (inside jokes, places we visited, etc).
  clues: [
    // Toronto
    { text: 'CN Tower', category: 'toronto' },
    { text: 'Subway', category: 'toronto' },
    { text: 'Streetcar', category: 'toronto' },
    { text: 'Raccoon', category: 'toronto' },
    { text: 'Maple leaf', category: 'toronto' },
    { text: 'Niagara Falls', category: 'toronto' },
    { text: 'Lake Ontario', category: 'toronto' },
    { text: 'Hockey', category: 'toronto' },
    { text: 'Poutine', category: 'toronto' },
    { text: 'Snowstorm', category: 'toronto' },
    { text: 'Ice skating', category: 'toronto' },
    { text: 'Moose', category: 'toronto' },
    { text: 'Skyscraper', category: 'toronto' },
    { text: 'Taking a selfie', category: 'toronto' },
    // Bus ride
    { text: 'Sleeping on the bus', category: 'bus' },
    { text: 'Car sick', category: 'bus' },
    { text: 'Road trip snacks', category: 'bus' },
    { text: 'Singing on the bus', category: 'bus' },
    { text: 'Bumpy road', category: 'bus' },
    { text: 'Seatbelt', category: 'bus' },
    { text: 'Window seat', category: 'bus' },
    { text: 'Are we there yet?', category: 'bus' },
    { text: 'Bathroom break', category: 'bus' },
    { text: 'Traffic jam', category: 'bus' },
    { text: 'Phone battery dying', category: 'bus' },
    { text: 'Packing a suitcase', category: 'bus' },
    { text: 'Reading a map', category: 'bus' },
    // Bible
    { text: "Noah's ark", category: 'bible' },
    { text: 'David and Goliath', category: 'bible' },
    { text: 'Jonah and the whale', category: 'bible' },
    { text: 'Walking on water', category: 'bible' },
    { text: 'Feeding the 5000', category: 'bible' },
    { text: 'Parting the Red Sea', category: 'bible' },
    { text: "Daniel in the lions' den", category: 'bible' },
    { text: 'Lost sheep', category: 'bible' },
    { text: 'Tower of Babel', category: 'bible' },
    { text: 'Zacchaeus in the tree', category: 'bible' },
    { text: 'Walls of Jericho', category: 'bible' },
    { text: 'Calming the storm', category: 'bible' },
    { text: 'Adam and Eve', category: 'bible' },
  ] as { text: string; category: Category }[],

  target: 10, // this many ✓ = score 100
  skipCooldownSec: 1.5, // Skip button is locked this long after a skip

  readyTitle: 'Ready?',
  readyText: 'Hold the phone facing YOU — no peeking, teammates!',
  readyHint: 'Act it out with NO words. Tap ✓ when they get it.',
  startText: 'Start ▶',
  gotItText: '✓ Got it',
  skipText: 'Skip ⏭',
  doneText: 'Done!',
  outOfCluesText: 'You used every clue!',

  teammateTitle: "🙈 Don't look at the actor's phone!",
  teammateText: 'Watch the actor and shout your guesses!',
  teammateHint: 'Clues can be about:',
  resultTitle: 'Charades clue mix',
};

export type TorontoContent = typeof content;
