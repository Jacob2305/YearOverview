// Team size, names, colors and holder rotation settings.
export const teamsConfig = {
  targetTeamSize: 4,
  minTeamSize: 2, // auto-shuffle never makes a team smaller than this (if possible)

  // Used in order. Each team also gets a symbol so color is never the only cue.
  teams: [
    { name: 'Road Runners', color: '#ff7a59', symbol: '🚗' },
    { name: 'Map Makers',   color: '#2ec4b6', symbol: '🗺️' },
    { name: 'Sun Chasers',  color: '#ffbf3c', symbol: '☀️' },
    { name: 'Trail Blazers', color: '#5aa9e6', symbol: '🥾' },
    { name: 'Wave Riders',  color: '#9b5de5', symbol: '🌊' },
    { name: 'Star Gazers',  color: '#f15bb5', symbol: '⭐' },
    { name: 'Mountain Goats', color: '#6a994e', symbol: '⛰️' },
    { name: 'Night Owls',   color: '#8d6e63', symbol: '🦉' },
    { name: 'Camp Fires',   color: '#e63946', symbol: '🔥' },
    { name: 'Paper Planes', color: '#457b9d', symbol: '✈️' },
  ],

  rotation: {
    // When someone taps "Pass to next person", the passer does NOT
    // count as having had a turn, so they get another chance later.
    passCountsAsTurn: false,
  },
};
