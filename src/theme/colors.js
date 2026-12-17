const forest = '#093D31';
const honey = '#F6BD54';
const ink = '#14241F';
const paper = '#FAFAF6';

export const COLORS = {
  emeraldPrimary: forest,
  brand: forest,
  surface: '#FFFFFF',
  warmSurface: '#FAF7F0',
  warningSurface: '#FDF2F2',
  onGold: '#052E25',
  emeraldDark: '#052E25',
  emeraldLight: '#16654D',
  emeraldSubtle: '#E4F2E9',
  goldAccent: '#C38A2B',
  goldLight: '#FFDE95',
  goldDark: '#825511',
  highlight: honey,
  background: paper,
  cardBg: '#F1F3EE',
  imageBg: '#F5F5F0',
  white: '#FFFFFF',
  textPrimary: ink,
  textSecondary: '#52635B',
  textMuted: '#65736B',
  textOnDark: '#FFFFFF',
  border: '#D9E1DA',
  borderLight: '#E8EDE7',
  badgeRed: '#B73538',
  successGreen: '#16704D',
  shadowDark: 'rgba(5,46,37,0.12)',
  shadowLight: 'rgba(5,46,37,0.04)',
};

export const FONT = {
  regular: 'PlusJakartaSans-Regular',
  medium: 'PlusJakartaSans-Medium',
  semi: 'PlusJakartaSans-SemiBold',
  bold: 'PlusJakartaSans-Bold',
  heavy: 'PlusJakartaSans-ExtraBold',
  display: 'PlayfairDisplay-Bold',
};

export function componentStyles(COLORS) {
  return {
  title: { fontFamily: FONT.heavy, fontSize: 24, letterSpacing: -0.8, color: COLORS.textPrimary },
  heading: { fontFamily: FONT.heavy, fontSize: 19, letterSpacing: -0.55, color: COLORS.textPrimary },
  label: { fontFamily: FONT.bold, fontSize: 13, color: COLORS.emeraldPrimary },
  body: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  action: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 15,
    backgroundColor: COLORS.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: { color: COLORS.white, fontFamily: FONT.bold, fontSize: 15, textAlign: 'center' },
  surface: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  topBar: {
    minHeight: 60,
    paddingHorizontal: 16,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topTitle: {
    color: COLORS.textPrimary,
    fontSize: 17,
    fontFamily: FONT.heavy,
    letterSpacing: -0.4,
    flexShrink: 1,
    textAlign: 'center',
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  field: {
    minHeight: 52,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
};

}
export const UI = componentStyles(COLORS);

export const NIGHT = {
  ...COLORS,
  brand: '#125842',
  emeraldPrimary: '#91EAC5',
  emeraldLight: '#62D3AA',
  emeraldSubtle: '#173D33',
  background: '#091712',
  surface: '#13251F',
  cardBg: '#1F332B',
  imageBg: '#20332B',
  warmSurface: '#332C1F',
  warningSurface: '#3D2223',
  textPrimary: '#F3F8F4',
  textSecondary: '#C0D3C9',
  textMuted: '#A1B7AC',
  goldAccent: '#F6BD54',
  goldDark: '#FFDA91',
  border: '#40584F',
  borderLight: '#2A4138',
  badgeRed: '#FF8E90',
  successGreen: '#7CDFAB',
};

const shadow = (height, opacity, radius, elevation) => ({
  shadowColor: forest,
  shadowOffset: { width: 0, height },
  shadowOpacity: opacity,
  shadowRadius: radius,
  elevation,
});
export const SHADOWS = {
  appleSoft: shadow(2, 0.06, 6, 2),
  appleMedium: shadow(5, 0.1, 14, 4),
  goldGlow: { ...shadow(3, 0.15, 8, 3), shadowColor: COLORS.goldAccent },
};
