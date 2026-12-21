// Everything you might want to tweak for the Senior Send-off round lives here.
// Any text that starts with "TODO:" is treated as "not filled in yet" and is hidden on screen.
export const content = {
  title: 'Senior Send-off',
  instructions: "Tap the letters to spell each senior's name. Then use their initials to make words!",

  // ---- Part 1: "Who's graduating?" ----
  part1Title: "Who's graduating?",
  part1Hint: 'Tap the letters in order to spell the name. Tap a placed letter to take it back.',
  // Each senior: the name is spelled from scrambled tiles. The FIRST letter becomes a tile in part 2.
  // photo: '' shows a 🎓 placeholder card. Real photos go in public/private-photos/ e.g. '/private-photos/mahlah.jpg'
  seniors: [
    { name: 'Mahlah', clue: 'TODO: optional visual clue', photo: '' },
    { name: 'Elijah', clue: 'TODO: optional visual clue', photo: '' },
    { name: 'Tim', clue: 'TODO: optional visual clue', photo: '' },
    { name: 'Aidan', clue: 'TODO: optional visual clue', photo: '' },
  ],
  skipText: 'Skip (show name)',
  correctText: 'Congrats, graduate!',
  wrongText: 'Not quite, try again!',
  celebrateSec: 1.6, // how long the 🎓 celebration shows before the next senior (game time)
  // When this many seconds are left and part 1 is not done, show a "jump to part 2" button.
  nudgeAtSecondsLeft: 60,
  nudgeText: 'Running low on time!',
  nudgeButton: 'Jump to META words →',

  // ---- Part 2: "META words" ----
  part2Title: 'META words',
  part2Hint: "Use the seniors' initials to build 4-letter words. Each tile once per word.",
  acceptedWords: ['team', 'meat', 'mate', 'tame', 'meta'], // lower-case; compared case-insensitively
  wordsNeeded: 4, // words that count for full part-2 points; any extra words are bonus
  submitText: 'Submit',
  clearText: 'Clear',
  duplicateText: 'Already found!',
  invalidText: 'Not a word here, try again!',

  // ---- Scoring (total is capped at 100) ----
  pointsPerName: 10, // spelled the name yourself
  pointsPerSkippedName: 4, // used the skip button
  pointsPerWord: 15, // for each of the first `wordsNeeded` words
  bonusWordPoints: 15, // each extra word; fills any points missed in part 1 (still capped at 100)

  doneText: 'Done!',

  // ---- Results screen (host) ----
  resultTitle: 'Congratulations, graduates! 🎓',
  alsoCelebrating: ['Jin', 'Cissy'],
  alsoCelebratingMessage: 'TODO: message for seniors',
  wordsLabel: 'META words:',
};

export type SeniorSendoffContent = typeof content;
