/**
 * Palette taken from the Granola design board:
 *   #291C0E espresso · #6E473B cocoa · #A78D78 toasted oat · #BEB5A9 stone · #E1D4C2 cream
 * Everything else is a tint/shade derived from those five.
 */
export const palette = {
  espresso: '#291C0E',
  cocoa: '#6E473B',
  oat: '#A78D78',
  stone: '#BEB5A9',
  cream: '#E1D4C2',
} as const;

export interface Theme {
  dark: boolean;
  bg: string;
  surface: string;
  surfaceAlt: string;
  card: string;
  border: string;
  text: string;
  textMuted: string;
  primary: string;
  onPrimary: string;
  accent: string;
  success: string;
  successBg: string;
  warning: string;
  warningBg: string;
  danger: string;
  dangerBg: string;
  chipOff: string;
  oatSafe: string; // toasted-oat accent (#A78D78) used for neutral 'delivered' chips and icons
  overlay: string;
}

export const lightTheme: Theme = {
  dark: false,
  bg: '#F3EADC',
  surface: '#F9F4EA',
  surfaceAlt: '#EBDFCD',
  card: '#FBF8F2',
  border: '#DCCDB8',
  text: palette.espresso,
  textMuted: '#7A6656',
  primary: palette.cocoa,
  onPrimary: '#FFF8EE',
  accent: '#B0653F',
  success: '#3F7A3C',
  successBg: '#E3EDD6',
  warning: '#9A5B00',
  warningBg: '#F6E4C4',
  danger: '#B3402F',
  dangerBg: '#F6DAD2',
  chipOff: palette.stone,
  oatSafe: palette.oat,
  overlay: 'rgba(41,28,14,0.45)',
};

export const darkTheme: Theme = {
  dark: true,
  bg: '#1A120A',
  surface: palette.espresso,
  surfaceAlt: '#3A2A1C',
  card: '#33241A',
  border: '#4E3A2C',
  text: palette.cream,
  textMuted: palette.oat,
  primary: palette.oat,
  onPrimary: palette.espresso,
  accent: '#D98A63',
  success: '#8FC48B',
  successBg: '#273A25',
  warning: '#E8B15A',
  warningBg: '#473210',
  danger: '#F0897A',
  dangerBg: '#4A221B',
  chipOff: '#5A4838',
  oatSafe: palette.oat,
  overlay: 'rgba(0,0,0,0.6)',
};
