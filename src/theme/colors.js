const forest = '#093D31';
const honey = '#F6BD54';
const ink = '#14241F';
const paper = '#FAFAF6';

export const COLORS = {
  emeraldPrimary: forest,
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

export const UI = {
  title: { fontFamily: FONT.heavy, fontSize: 24, letterSpacing: -0.8, color: ink },
  heading: { fontFamily: FONT.heavy, fontSize: 19, letterSpacing: -0.55, color: ink },
  label: { fontFamily: FONT.bold, fontSize: 13, color: forest },
  body: { fontFamily: FONT.medium, fontSize: 14, lineHeight: 21, color: COLORS.textSecondary },
  action: {
    minHeight: 50,
    paddingHorizontal: 18,
    borderRadius: 15,
    backgroundColor: forest,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  actionText: { color: COLORS.white, fontFamily: FONT.bold, fontSize: 15, textAlign: 'center' },
  surface: {
    backgroundColor: COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  topBar: {
    minHeight: 60,
    paddingHorizontal: 16,
    backgroundColor: COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  topTitle: {
    color: ink,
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
    backgroundColor: COLORS.white,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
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
