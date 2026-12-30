// Unified Ledgerly design tokens (docs/DESIGN.md)
export const BrandColors = {
  blue: '#1A56DB',
  blueDark: '#1240A8',
  blueLight: '#3D7FF5',
  blueContainer: '#DCEAFF',
  green: '#0D9E6A',
  greenDark: '#087A50',
  greenLight: '#1BBF82',
  greenContainer: '#D2F5E9',
  red: '#DE2027',
  redDark: '#B01018',
  redContainer: '#FFE4E4',
  gold: '#F5A623',
  goldDark: '#D48A0A',
  goldContainer: '#FFF1D0',
  teal: '#0097A7',
  tealDark: '#006978',
  tealContainer: '#D0F5F8',
};

export interface ThemePalette {
  isDark: boolean;
  bg: string;
  surface: string;
  card: string;
  border: string;
  text: string;
  muted: string;
  primary: string;
  primaryDark: string;
  success: string;
  danger: string;
  warning: string;
  secondary: string;
}

export const DarkPalette: ThemePalette = {
  isDark: true,
  bg: '#0D1117',
  surface: '#161B22',
  card: '#21262D',
  border: '#30363D',
  text: '#E6EDF3',
  muted: '#8B949E',
  primary: BrandColors.blue,
  primaryDark: BrandColors.blueDark,
  success: BrandColors.green,
  danger: BrandColors.red,
  warning: BrandColors.gold,
  secondary: BrandColors.teal,
};

export const LightPalette: ThemePalette = {
  isDark: false,
  bg: '#F6F8FA',
  surface: '#FFFFFF',
  card: '#F0F3F6',
  border: '#D0D7DE',
  text: '#0D1117',
  muted: '#57606A',
  primary: BrandColors.blue,
  primaryDark: BrandColors.blueDark,
  success: BrandColors.green,
  danger: BrandColors.red,
  warning: BrandColors.gold,
  secondary: BrandColors.teal,
};

export const ColorSwatches = [
  '#1A56DB',
  '#0D9E6A',
  '#0097A7',
  '#F5A623',
  '#DE2027',
  '#7C3AED',
];
