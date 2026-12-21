// Everything you might want to tweak for the New Faces round lives here.
// Real photos go in the git-ignored public/private-photos/ folder, e.g.
//   photo: '/private-photos/new-alex.jpg'
// Leave photo as '' to show an emoji placeholder card instead.
export const content = {
  title: 'New Faces',
  instructions: 'Clues appear one at a time. Guess which newcomer it is - the sooner you guess right, the more points!',

  // TODO: fill in real newcomers and their (approved!) fun facts.
  // Placeholder facts mention the number so the TODO version can be tested.
  newcomers: [
    { name: 'TODO: Newcomer 1', photo: '', facts: ['TODO: fun fact 1 (Newcomer 1)', 'TODO: fun fact 2 (Newcomer 1)', 'TODO: fun fact 3 (Newcomer 1)'] },
    { name: 'TODO: Newcomer 2', photo: '', facts: ['TODO: fun fact 1 (Newcomer 2)', 'TODO: fun fact 2 (Newcomer 2)', 'TODO: fun fact 3 (Newcomer 2)'] },
    { name: 'TODO: Newcomer 3', photo: '', facts: ['TODO: fun fact 1 (Newcomer 3)', 'TODO: fun fact 2 (Newcomer 3)', 'TODO: fun fact 3 (Newcomer 3)'] },
    { name: 'TODO: Newcomer 4', photo: '', facts: ['TODO: fun fact 1 (Newcomer 4)', 'TODO: fun fact 2 (Newcomer 4)', 'TODO: fun fact 3 (Newcomer 4)'] },
    { name: 'TODO: Newcomer 5', photo: '', facts: ['TODO: fun fact 1 (Newcomer 5)', 'TODO: fun fact 2 (Newcomer 5)', 'TODO: fun fact 3 (Newcomer 5)'] },
  ],

  // Extra wrong-answer names (optional). Choices come from the other newcomers first.
  decoyNames: [] as string[],

  choicesPerQuestion: 4,
  clueEverySec: 8, // next clue appears automatically after this many seconds
  welcomeSec: 2, // how long the "Welcome, NAME!" card shows after answering
  pointsByClue: [3, 2, 1], // points for a correct answer on clue 1, 2, 3

  // Placeholder faces for newcomers without a photo (picked by seed).
  placeholderFaces: ['😎', '🤠', '🥳', '🤓', '😺', '🦊', '🐼', '🐸'],

  // On-screen text
  clueText: 'Clue', // "Clue 1 / 3"
  nextClueText: 'Next clue ➜',
  whoText: 'Who is it?',
  welcomeText: 'Welcome, {name}! 👋',
  correctText: 'Correct! +{points}',
  wrongText: 'Not quite!',
  doneText: 'Done!',
  resultTitle: 'Welcome to CBM Youth!',
};

export type NewFacesContent = typeof content;
