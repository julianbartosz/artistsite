import localFont from 'next/font/local';

/** Families behind the FONT_PRESETS pairings; only the active preset's files are fetched by the browser. */
export const inter = localFont({
  src: [
    { path: './fonts/inter-latin-wght-normal.woff2', weight: '100 900', style: 'normal' },
    { path: './fonts/inter-latin-wght-italic.woff2', weight: '100 900', style: 'italic' },
  ],
  variable: '--font-inter',
  display: 'swap',
  preload: false,
});

export const sourceSerif = localFont({
  src: [
    { path: './fonts/source-serif-4-latin-wght-normal.woff2', weight: '200 900', style: 'normal' },
    { path: './fonts/source-serif-4-latin-wght-italic.woff2', weight: '200 900', style: 'italic' },
  ],
  variable: '--font-source-serif',
  display: 'swap',
  preload: false,
});

export const fraunces = localFont({
  src: [{ path: './fonts/fraunces-latin-wght-normal.woff2', weight: '100 900', style: 'normal' }],
  variable: '--font-fraunces',
  display: 'swap',
  preload: false,
});

export const dmSans = localFont({
  src: [
    { path: './fonts/dm-sans-latin-wght-normal.woff2', weight: '100 900', style: 'normal' },
    { path: './fonts/dm-sans-latin-wght-italic.woff2', weight: '100 900', style: 'italic' },
  ],
  variable: '--font-dm-sans',
  display: 'swap',
  preload: false,
});

export const spaceGrotesk = localFont({
  src: [{ path: './fonts/space-grotesk-latin-wght-normal.woff2', weight: '300 700', style: 'normal' }],
  variable: '--font-space-grotesk',
  display: 'swap',
  preload: false,
});

export const playfairDisplay = localFont({
  src: [
    { path: './fonts/playfair-display-latin-wght-normal.woff2', weight: '400 900', style: 'normal' },
    { path: './fonts/playfair-display-latin-wght-italic.woff2', weight: '400 900', style: 'italic' },
  ],
  variable: '--font-playfair',
  display: 'swap',
  preload: false,
});

export const siteFontVariables = [
  inter.variable,
  sourceSerif.variable,
  fraunces.variable,
  dmSans.variable,
  spaceGrotesk.variable,
  playfairDisplay.variable,
].join(' ');
