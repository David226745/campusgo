// Antonine-inspired white and blue palettes.

const WHITE = '#FFFFFF';
const BLUE = '#0F5CA8';
const UA_BLUE = '#0F5CA8';
const SKY = '#8CC4F5'; // light blue for highlights on blue

export const lightColors = {
  primary: UA_BLUE,
  primaryLight: '#E3EEF9', // pale blue tint for selected rows
  secondary: BLUE,
  navigationBar: WHITE,
  tabActive: UA_BLUE, // focused tab on the blue bar
  tabInactive: '#526E8C',
  onSecondaryMuted: '#D7EAFC', // soft blue-grey text on blue
  accent: SKY,
  bg: WHITE,
  card: '#F4F8FD',
  surfaceMuted: '#EAEFF4',
  text: '#164F86',
  muted: '#5B6B7C',
  border: '#DCE3EA',
  onPrimary: WHITE, // text and icons on UA blue
  onPrimaryMuted: '#D4E4F5',
  success: '#1E9E6A',
  successLight: '#DDF5EA',
  onSuccess: WHITE,
  dangerSurface: '#9B3833',
  danger: '#D93A34',
  dangerLight: '#FDE4E2',
  warning: '#B97A00',
  warningLight: '#FFF3D1',
  shadow: 'rgba(15, 92, 168, 0.12)',
};

export const darkColors = {
  ...lightColors,
  primary: '#BBDFFF', // lighter UA blue, readable on the dark background
  primaryLight: '#2369AA',
  secondary: '#1764AA',
  navigationBar: WHITE,
  tabActive: UA_BLUE,
  tabInactive: '#526E8C',
  onPrimary: '#164F86',
  onSecondaryMuted: '#D7EAFC',
  bg: '#104E8B',
  card: '#1764AA',
  surfaceMuted: '#216AAF',
  text: WHITE,
  muted: '#D7EAFC',
  border: '#528BC0',
  success: '#83D5AD',
  successLight: '#203E37',
  onSuccess: '#081826',
  dangerSurface: '#793B41',
  danger: '#FFACA2',
  dangerLight: '#4C3036',
  warning: '#FFD191',
  warningLight: '#44392B',
  shadow: 'rgba(15, 70, 125, 0.24)',
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

// Soft drop shadow used by cards and floating buttons
export const shadow = (colors) => ({ boxShadow: `0px 6px 16px ${colors.shadow}` });
