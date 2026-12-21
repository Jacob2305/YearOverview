// Colors and fonts. CSS variables in styles.css are generated from this.
export const theme = {
  colors: {
    bg: '#fff4e0', // warm paper map
    ink: '#2b2118',
    road: '#ff7a59',
    accent: '#2ec4b6',
    sun: '#ffbf3c',
    sky: '#5aa9e6',
    good: '#2a9d4b',
    bad: '#d64545',
    card: '#ffffff',
    muted: '#8a7a6a',
  },
  font: `'Nunito', 'Trebuchet MS', system-ui, sans-serif`,
  radius: '18px',
} as const;

export function applyTheme() {
  const root = document.documentElement.style;
  for (const [k, v] of Object.entries(theme.colors)) root.setProperty(`--${k}`, v);
  root.setProperty('--font', theme.font);
  root.setProperty('--radius', theme.radius);
}
