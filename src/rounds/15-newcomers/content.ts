// "4 more newcomers!" side stop (August).
// Everything you might want to change is here: names, spellings, verses, photos, points and text.
// Photos are optional: put one in the git-ignored public/private-photos/ folder and set `photo`
// (e.g. '/private-photos/newcomer-sarah-1.jpg'). No photo (or a missing file) shows the emoji instead.

export interface Verse {
  ref: string; // book chapter:verse, shown so players can flip to it
  text: string; // the KJV text WITH the name; the game blanks the name out ("____")
}

export interface Newcomer {
  id: string; // letters/digits only (used in a shared key)
  name: string; // shown once the card is answered
  // Cards with the same `group` are interchangeable: the right name in either one counts.
  // (Both Sarah cards are group 'sarah', so "Sarah" is right in both.)
  group: string;
  // Spellings that count. The whole answer OR its first word is compared, so
  // "Sarah Lin" and "sara p" count as Sarah. Case, spaces and punctuation ignored.
  accept: string[];
  emoji: string; // avatar when there is no photo
  photo?: string; // optional, shown once the card is answered
  verse?: Verse; // the clue; no verse = show `clue` instead
  clue?: string;
}

// TODO(owner): double-check the verse text (King James Version, quoted from memory).
// Cards are shown in this order, top to bottom.
const newcomers: Newcomer[] = [
  {
    id: 'sarah1', name: 'Sarah', group: 'sarah', accept: ['Sarah', 'Sara'], emoji: '🙋‍♀️',
    verse: {
      ref: 'Genesis 49:31',
      text: 'There they buried Abraham and Sarah his wife; there they buried Isaac and Rebekah his wife; and there I buried Leah.',
    },
  },
  {
    id: 'john', name: 'John', group: 'john', accept: ['John', 'Jon'], emoji: '🙋‍♂️',
    verse: {
      ref: 'Acts 4:6',
      text: 'And Annas the high priest, and Caiaphas, and John, and Alexander, and as many as were of the kindred of the high priest, were gathered together at Jerusalem.',
    },
  },
  {
    id: 'sarah2', name: 'Sarah', group: 'sarah', accept: ['Sarah', 'Sara'], emoji: '🙋‍♀️',
    verse: {
      ref: '1 Peter 3:6',
      text: 'Even as Sara obeyed Abraham, calling him lord: whose daughters ye are, as long as ye do well, and are not afraid with any amazement.',
    },
  },
  {
    id: 'isabella', name: 'Isabella', group: 'isabella', accept: ['Isabella', 'Isabela', 'Izabella'], emoji: '🙋‍♀️',
    clue: 'Process of elimination :)',
  },
];

export const content = {
  title: '4 More Newcomers!',
  instructions: 'Look up each verse and fill in the missing name. Any teammate can answer any card!',
  heading: '4 more newcomers!',
  newcomers,
  pointsPerNewcomer: 25, // score = this × cards answered (capped at 100)
  // Small typos allowed: 1 wrong/missing/extra letter for names of this many letters or more.
  typoMinLength: 4,
  blank: '____', // replaces the name in the verse
  text: {
    newcomer: 'Newcomer', // + number, card heading
    placeholder: 'Name…',
    check: 'Check',
    wrong: 'Not quite, try again!',
    empty: 'Type a name first.',
    otherCard: "That's another newcomer! 👉 try a different card.",
    namedBy: 'named by',
    welcome: '🎉 Welcome, Sarah, Sarah, John and Isabella!',
    clear: 'Clear stage → back to the road',
    cleared: '✅ Stage cleared!',
    waiting: 'Waiting for your teammates to clear the stage…',
    timeUp: "⏰ Time's up!",
    named: 'named',
    clearing: 'Clearing',
    noScores: 'No scores yet.',
  },
};

export type NewcomersContent = typeof content;
