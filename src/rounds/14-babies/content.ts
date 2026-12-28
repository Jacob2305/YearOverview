// Babies side stop (May–June): "Who are the babies that joined us this year?"
// Everything you might want to change is here: names, spellings, photos, points and text.
// Photos live in the git-ignored public/private-photos/ folder (served at /private-photos/...).
// A missing photo shows a "📷 TODO" card with the file name instead.

export interface Baby {
  id: string; // letters/digits only (used in a shared key)
  name: string; // shown once it is answered
  accept: string[]; // spellings that count (case and spaces ignored)
  photoBefore: string; // shown until the box is answered
  photoAfter: string; // shown once it is answered
  hint?: string; // shown under the box when "💡 Hint" is tapped (free, no points off)
}

export const content = {
  title: 'Baby Blessings',
  instructions: 'Name the two babies who joined us this year. Any teammate can answer either box!',
  question: 'Who are the babies that joined us this year?',
  // Left box first, then right box.
  babies: [
    { id: 'cedar', name: 'Cedar', accept: ['Cedar'], photoBefore: '/private-photos/cedar_1.jpg', photoAfter: '/private-photos/cedar_2.png',
      hint: 'Type of wood in 2 Samuel 5:11' },
    { id: 'elliot', name: 'Elliot', accept: ['Elliot', 'Elliott', 'Eliot', 'Eliott'], photoBefore: '/private-photos/elliot_1.jpg', photoAfter: '/private-photos/elliot_2.png',
      hint: 'root name Elijah/Elisha' },
  ] as Baby[],
  pointsPerBaby: 50, // score = this × babies named (capped at 100)
  // Small typos allowed: 1 wrong/missing/extra letter for names of this many letters or more.
  typoMinLength: 4,
  text: {
    placeholder: 'Name…',
    check: 'Check',
    hint: '💡 Hint', // the button under each box (only for babies with a hint)
    wrong: 'Not quite, try again!',
    empty: 'Type a name first.',
    otherBox: "That's the other baby! 👉 Try the other box.",
    namedBy: 'named by',
    welcome: '🎉 Welcome, Cedar and Elliot!',
    clear: 'Clear stage → back to the road',
    cleared: '✅ Stage cleared!',
    waiting: 'Waiting for your teammates to clear the stage…',
    timeUp: "⏰ Time's up!",
    babies: 'babies',
    clearing: 'Clearing',
    noScores: 'No scores yet.',
    named: 'named',
  },
};

export type BabiesContent = typeof content;
