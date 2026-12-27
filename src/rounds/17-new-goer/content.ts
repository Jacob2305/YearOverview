// "New Goer" side stop (September, after Volunteer Day): who left CBM this year?
// Just for fun, NO points. Each player does it on their own phone, at their own pace.
// Everything you might want to change is here: question, answers, photo and text.
// The photo lives in the git-ignored public/private-photos/ folder (served at /private-photos/...).
// A missing photo shows a "📷 Photo coming soon" card instead.

export const content = {
  // "Newcomer" struck through (a combining long stroke after each letter), then the new name.
  title: '"N̶e̶w̶c̶o̶m̶e̶r̶" - New Goer!',
  instructions: '',

  // ---- screen 1: the question ----
  question: 'Who left CBM this year? To go to the unknown land of DC?',
  answer: 'Phillip', // shown on "Tell me!" and on the ✅ line
  // Answers that count (case, spaces and punctuation ignored).
  accept: ['Phillip', 'Philip', 'Phil'],
  // Of those, the ones where 1 wrong/missing/extra letter is still OK (e.g. "Phillipp").
  typoOk: ['Phillip'],
  tellMeAfter: 3, // wrong tries before the "Tell me!" button shows
  rightMs: 1500, // how long "✅ Phillip!" shows before the next screen

  // ---- screen 2: do you miss him? ----
  missQuestion: 'Do you miss him?',
  yes: 'Yes',
  no: 'No',
  // Shown after either answer.
  photo: '/private-photos/yes.jpg',
  photoAspect: 960 / 1707, // width / height of the photo (keeps the space while it loads)
  photoAlt: 'Phillip',
  yesText: 'He misses you too (probably?). But maybe not as much as her 🤡',
  noText: 'dw, he only thinks of her now, not us 🤡',

  text: {
    placeholder: 'Name…',
    check: 'Check',
    wrong: 'Not quite, try again!',
    empty: 'Type a name first.',
    tellMe: 'Tell me!',
    toldPrefix: "It's", // "It's Phillip!" after Tell me!
    done: 'Done',
    youreDone: '✅ Done!',
    waiting: 'Waiting for your team…',
    photoSoon: 'Photo coming soon',
    timeUp: "⏰ Time's up!",
    answered: 'answered', // "3/4 answered" (results + host card)
    justForFun: 'No points, just for funzies 🤡',
  },
};

export type NewGoerContent = typeof content;
