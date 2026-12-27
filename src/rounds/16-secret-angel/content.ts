// Secret Angel side stop (December, the very last stop): "Who graciously hosted Secret Angel?"
// Everything you might want to change is here: answers, photo, glasses position, timings, points and text.
// The photo lives in the git-ignored public/private-photos/ folder (served at /private-photos/...).
// A missing photo shows a "📷 TODO" card and the glasses spin into its middle instead.

/** Where the pixel sunglasses land, in % of the photo box (so it works at any phone width). */
export interface GlassesSpot {
  x: number; // % from the left edge to the CENTER of the glasses
  y: number; // % from the top edge to the CENTER of the glasses
  width: number; // % of the photo width
  rotate: number; // final tilt in degrees (negative = counter-clockwise)
}

export const content = {
  title: 'Secret Angel',
  instructions: 'One last question! Any teammate can answer it for the whole team.',
  question: 'Who graciously hosted Secret Angel?',
  // Answers that count (case, spaces and punctuation ignored).
  accept: ['Samuel', 'Sam', 'Unc'],
  // Of those, the ones where 1 wrong/missing/extra letter is still OK (e.g. "Samual").
  typoOk: ['Samuel'],
  points: 100, // score for naming the host (nothing off for wrong tries)

  photo: '/private-photos/unc.jpg',
  photoAspect: 1335 / 1599, // width / height of the photo (keeps the space while it loads)
  caption: 'Appreciate you, Unc :)',

  // The person in the white sweater leaning on the piano (top right of the photo).
  // Tune with the sliders at /dev/round/secret-angel, then paste the numbers here.
  glasses: { x: 73.5, y: 10.1, width: 8.5, rotate: -9 } as GlassesSpot,
  // Used when the photo is missing: right in the middle of the placeholder card.
  glassesNoPhoto: { x: 50, y: 50, width: 40, rotate: 0 } as GlassesSpot,

  flyMs: 3500, // how long the glasses spin in from the left (slow = more dramatic)
  spins: 2, // full turns while flying in
  buttonDelayMs: 3000, // after the glasses land, wait this long before the button shows

  text: {
    placeholder: 'Name…',
    check: 'Check',
    wrong: 'Not quite, try again!',
    empty: 'Type a name first.',
    namedBy: 'named by',
    button: 'Complete overview',
    done: '✅ Ready for the overview!',
    waiting: 'Waiting for your teammates…',
    timeUp: "⏰ Time's up!",
    noteNotYet: 'Thinking…',
    noteNamed: 'Named!',
    noteFinishing: 'Finishing',
    detailNamed: 'Named the host',
    detailNotNamed: 'Host not named',
    noScores: 'No scores yet.',
  },
};

export type SecretAngelContent = typeof content;
