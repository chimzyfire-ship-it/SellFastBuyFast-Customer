const forest = '#105440';
const honey = '#F4C76E';

export const COLORS = {
  emeraldPrimary: forest,
  brand: forest,
  surface: '#FFFFFF',
  warmSurface: '#FCF3DE',
  warningSurface: '#FFF1F0',
  onGold: '#16342C',
  emeraldDark: '#10392E',
  emeraldLight: '#176549',
  emeraldSubtle: '#E2F1EA',
  goldAccent: '#A87118',
  goldLight: '#FFE1A0',
  goldDark: '#80500B',
  highlight: honey,
  background: '#F7F7F4',
  cardBg: '#ECEEEB',
  imageBg: '#F1F2EF',
  photoShade: 'rgba(40,48,44,0.068)',
  segmentSelected: '#FFFFFF',
  photoButton: 'rgba(255,255,255,0.94)',
  onPhotoButton: '#20312C',
  white: '#FFFFFF',
  textPrimary: '#191F1D',
  textSecondary: '#515B57',
  textMuted: '#606863',
  textOnDark: '#FFFFFF',
  border: '#D4D9D6',
  borderLight: '#E8EAE7',
  badgeRed: '#B32936',
  successGreen: '#146947',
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
  title: { fontFamily: FONT.bold, fontSize: 26, letterSpacing: -0.85, color: COLORS.textPrimary },
  heading: { fontFamily: FONT.bold, fontSize: 20, letterSpacing: -0.6, color: COLORS.textPrimary },
  label: { fontFamily: FONT.bold, fontSize: 13, color: COLORS.emeraldPrimary },
  body: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  action: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: COLORS.brand,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: { color: COLORS.white, fontFamily: FONT.bold, fontSize: 15, textAlign: 'center' },
  // Only shade catalogue previews. Keep the full-screen gallery true to the original.
  photoShade: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    backgroundColor: COLORS.photoShade,
  },
  segmentTrack: {
    flexDirection: 'row', padding: 4, borderRadius: 16, backgroundColor: COLORS.cardBg,
  },
  segment: {
    flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 12,
  },
  segmentSelected: {
    backgroundColor: COLORS.segmentSelected,
    shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.1,
    shadowRadius: 3, elevation: 2,
  },
  segmentText: { fontFamily: FONT.semi, fontSize: 14, color: COLORS.textSecondary, textAlign: 'center' },
  segmentSelectedText: { fontFamily: FONT.bold, color: COLORS.textPrimary },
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
  brand: '#197456',
  emeraldPrimary: '#90DABC',
  emeraldLight: '#84CEAE',
  emeraldSubtle: '#223C33',
  background: '#121415',
  surface: '#1F2223',
  cardBg: '#2B2E2F',
  imageBg: '#303334',
  photoShade: 'rgba(17,23,21,0.14)',
  segmentSelected: '#454949',
  photoButton: 'rgba(39,42,43,0.92)',
  onPhotoButton: '#F7F8F7',
  warmSurface: '#372F21',
  warningSurface: '#412629',
  textPrimary: '#F3F4F3',
  textSecondary: '#C0C5C3',
  textMuted: '#A5ABA9',
  goldAccent: '#EAC477',
  goldDark: '#F5D28D',
  border: '#454A49',
  borderLight: '#303434',
  badgeRed: '#FF9099',
  successGreen: '#88D8AE',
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
