// Antonine-inspired white and blue palettes.
// Light: white cards on a soft blue-grey page, deep navy text, UA blue actions.
// Dark: deep navy surfaces (not bright blue) so text and photos stay readable at night.

const WHITE = '#FFFFFF';
const UA_BLUE = '#0F5CA8';
const SKY = '#8CC4F5'; // light blue for highlights on blue

export const lightColors = {
  primary: UA_BLUE,
  primaryLight: '#E3EEF9', // pale blue tint for selected rows and icon circles
  secondary: UA_BLUE, // header, hero and highlight cards
  navigationBar: WHITE, // bottom tab bar
  tabActive: UA_BLUE,
  tabInactive: '#6B7F95',
  onSecondaryMuted: '#D7EAFC', // soft blue-grey text on blue
  accent: SKY,
  bg: '#F3F6FA',
  card: WHITE,
  surfaceMuted: '#EAF0F6',
  text: '#0E2D4E', // deep navy: better contrast than brand blue for body text
  muted: '#5A6B7E',
  border: '#DCE4ED',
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
  shadow: 'rgba(14, 45, 78, 0.10)',
  overlay: 'rgba(8, 22, 40, 0.55)', // behind modals and on photos
};

export const darkColors = {
  ...lightColors,
  primary: '#6FB1F2', // UA blue, lightened to stay readable on navy
  primaryLight: '#173556',
  secondary: '#0F4C8A',
  navigationBar: '#101F33',
  tabActive: SKY,
  tabInactive: '#7D93AD',
  onSecondaryMuted: '#C9DEF3',
  bg: '#0B1726',
  card: '#13243A',
  surfaceMuted: '#1C3250',
  text: '#EAF2FB',
  muted: '#9FB4CB',
  border: '#2A4466',
  onPrimary: '#05213D',
  onPrimaryMuted: '#0E3A63',
  success: '#5FD3A0',
  successLight: '#14382C',
  onSuccess: '#04261A',
  dangerSurface: '#6B2A2E',
  danger: '#FF8A80',
  dangerLight: '#3E1F24',
  warning: '#FFC266',
  warningLight: '#3A2E17',
  shadow: 'rgba(0, 0, 0, 0.35)',
  overlay: 'rgba(0, 0, 0, 0.6)',
};

export const radius = { sm: 10, md: 16, lg: 24, pill: 999 };

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };

/** Soft card/button shadow. Linked to UI cards and floating CartButton. */
export const shadow = (colors) => ({ boxShadow: `0px 6px 16px ${colors.shadow}` });
