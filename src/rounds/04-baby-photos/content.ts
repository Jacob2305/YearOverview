// Everything you might want to tweak for the Baby Photos round lives here.
// Real photos go in the git-ignored public/private-photos/ folder, e.g.
//   babyPhoto: '/private-photos/baby-sam.jpg', nowPhoto: '/private-photos/now-sam.jpg'
// Leave a photo as '' to show a placeholder card instead.
export const content = {
  title: 'Baby Photos',
  instructions: 'Tap a baby, then tap who they grew up to be (or drag the baby onto them). Check when all are paired!',

  // TODO: fill in real names and photos (ask permission first!).
  people: [
    { name: 'TODO: Name 1', babyPhoto: '', nowPhoto: '' },
    { name: 'TODO: Name 2', babyPhoto: '', nowPhoto: '' },
    { name: 'TODO: Name 3', babyPhoto: '', nowPhoto: '' },
    { name: 'TODO: Name 4', babyPhoto: '', nowPhoto: '' },
    { name: 'TODO: Name 5', babyPhoto: '', nowPhoto: '' },
    { name: 'TODO: Name 6', babyPhoto: '', nowPhoto: '' },
  ],

  perScreen: 3, // pairs shown per set (6 people / 3 = 2 sets)

  // Silly accessories for placeholder cards. A placeholder baby and the matching
  // placeholder person wear the SAME accessory, so testers can win without photos.
  // Needs at least `perScreen` entries.
  accessories: ['🎀', '🧢', '🍼', '🕶️', '🎩', '👑'],

  // On-screen text
  babyLabel: 'Baby', // "Baby #1"
  leftHeader: 'Babies',
  rightHeader: 'Now',
  checkText: 'Check ✓',
  pairAllText: 'Pair them all to check',
  nextText: 'Next set ➜',
  finishText: 'Finish ➜',
  setText: 'Set', // "Set 1 / 2"
  correctText: 'correct!',
  doneText: 'Done!',
  resultTitle: 'Who grew up to be who?',
};

export type BabyPhotosContent = typeof content;
