// Everything you might want to tweak for the "Zoom Out" round lives here.

// TODO: rename the event if you like (used in the title).
const eventName = 'YWC';

export interface ZoomPhoto {
  // Path to a real photo, e.g. '/private-photos/ywc-1.jpg' (put files in public/private-photos/).
  // Leave '' to use the emoji placeholder instead.
  photo: string;
  answer: string; // must be one of `choices`
  choices: string[]; // exactly 4; shown in a seeded-shuffled order
  // Where the zoom starts, as fractions of the photo (0..1). Leave out for a seeded random spot.
  focus?: { x: number; y: number };
  // Fallback "photo" when `photo` is empty or fails to load.
  placeholderEmoji: string;
  placeholderBg: string; // background color of the placeholder scene
}

// TODO: replace with real YWC photos. Questions must be answerable just by
// LOOKING at the photo (no memory of the event needed).
const photos: ZoomPhoto[] = [
  { photo: '', answer: 'Pizza', choices: ['Pizza', 'Taco', 'Cheese', 'Pie'], focus: { x: 0.42, y: 0.4 }, placeholderEmoji: '🍕', placeholderBg: '#fff1c9' },
  { photo: '', answer: 'Bus', choices: ['Bus', 'Train', 'Car', 'Boat'], focus: { x: 0.6, y: 0.45 }, placeholderEmoji: '🚌', placeholderBg: '#cfeaff' },
  { photo: '', answer: 'Beach', choices: ['Beach', 'Desert', 'Park', 'Pool'], focus: { x: 0.45, y: 0.6 }, placeholderEmoji: '🏖️', placeholderBg: '#bfe6ff' },
  { photo: '', answer: 'Guitar', choices: ['Guitar', 'Violin', 'Drum', 'Piano'], focus: { x: 0.4, y: 0.6 }, placeholderEmoji: '🎸', placeholderBg: '#ffd9e4' },
  { photo: '', answer: 'Mountain', choices: ['Mountain', 'Volcano', 'Iceberg', 'Pyramid'], focus: { x: 0.55, y: 0.35 }, placeholderEmoji: '⛰️', placeholderBg: '#dff3d6' },
];

export const content = {
  eventName,
  title: `Zoom Out: ${eventName}`,
  instructions: 'The photo slowly zooms out. Tap the right answer as fast as you can!',
  photos,

  // Zoom
  startZoom: 8, // how zoomed in each photo starts (8 = 8x)
  zoomSeconds: 20, // time to zoom all the way out
  holdSeconds: 5, // extra time at full zoom-out before the photo is skipped (0 points)

  // Scoring (per photo)
  maxPoints: 100, // answer during the grace time = full points
  minPoints: 30, // correct answer at full zoom-out still gets this
  graceSeconds: 1.5, // full points if answered this fast
  wrongPenalty: 15, // points taken off this photo's answer per wrong guess
  lockoutSeconds: 2, // wrong guess = buttons locked this long (then try again)
  revealSeconds: 2.5, // how long the full photo + answer is shown before the next

  // Text
  questionText: 'What is it?',
  correctText: '✓ Correct!',
  wrongText: '✗ Nope',
  skippedText: '⏱ Too slow',
  answerPrefix: 'It was:',
  lockedText: 'Wait…',
  doneText: 'Done!',
};

export type YwcContent = typeof content;
