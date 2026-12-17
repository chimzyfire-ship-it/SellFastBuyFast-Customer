import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useRef, useState } from 'react';
import {
  Image,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '../../navigation/NavigationContext';
import { useReducedMotion } from '../../components/AppModal';
import { FONT } from '../../theme/colors';

const slides = [
  {
    image: require('../../../assets/onboarding-shopping-hero.jpg'),
    title: 'Everyday essentials.',
    accent: 'Unexpected finds.',
    body: 'Shop fashion, tech, home and more from stores across Nigeria.',
  },
  {
    image: require('../../../assets/onboarding-payments-hero.jpg'),
    title: 'Ready to pay?',
    accent: 'Choose your way.',
    body: 'Review your total and choose from the payment options at checkout.',
  },
  {
    image: require('../../../assets/onboarding-slide3.jpg'),
    title: 'From the store',
    accent: 'to your door.',
    body: 'Check delivery options for your area and follow your order in Profile.',
  },
];

export default function OnboardingScreen() {
  const { COLORS, UI } = useTheme();
  const s = useStyles();
  const { reset, navigate } = useNavigation();
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const reduced = useReducedMotion();
  const [page, setPage] = useState(0);
  const pager = useRef(null);
  const slide = slides[page];
  const shop = () => reset('home');
  return (
    <ScrollView style={s.screen} contentContainerStyle={{ flexGrow: 1, paddingBottom: bottom + 12 }}>
      <View style={{ height: Math.max(250, height * 0.5), flexGrow: 1 }}>
        <ScrollView
          ref={pager}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          onLayout={() => pager.current?.scrollTo({ x: page * width, animated: false })}
          onMomentumScrollEnd={(e) =>
            setPage(
              Math.max(0, Math.min(slides.length - 1, Math.round(e.nativeEvent.contentOffset.x / width))),
            )
          }
        >
          {slides.map((item) => (
            <Image
              key={item.title}
              source={item.image}
              resizeMode="cover"
              style={{ width, height: '100%' }}
            />
          ))}
        </ScrollView>
        <LinearGradient
          pointerEvents="none"
          style={StyleSheet.absoluteFill}
          colors={['rgba(5,46,37,0.68)', 'transparent', 'transparent', COLORS.emeraldDark]}
          locations={[0, 0.35, 0.65, 1]}
        />
        <View style={[s.header, { top: top + 8 }]}>
          <Image
            source={require('../../../assets/sellfastbuyfast-logo-white.png')}
            accessibilityLabel="SellFastBuyFast"
            resizeMode="contain"
            style={{ width: 138, height: 42 }}
          />
          <TouchableOpacity accessibilityRole="button" onPress={shop} style={s.skip}>
            <Text style={s.skipText}>Skip</Text>
          </TouchableOpacity>
        </View>
      </View>
      <View style={s.copy}>
        <View style={s.pages} accessibilityRole="tablist">
          {slides.map((item, i) => (
            <TouchableOpacity
              key={item.title}
              accessibilityRole="tab"
              accessibilityState={{ selected: page === i }}
              accessibilityLabel={'Introduction ' + (i + 1)}
              style={s.page}
              onPress={() => {
                setPage(i);
                pager.current?.scrollTo({ x: i * width, animated: !reduced });
              }}
            >
              <View style={[s.line, page === i && { backgroundColor: COLORS.highlight }]} />
            </TouchableOpacity>
          ))}
        </View>
        <Text accessibilityRole="header" style={[s.title, { fontSize: Math.min(39, width * 0.086) }]}>
          {slide.title}
          {'\n'}
          <Text style={{ color: COLORS.goldLight }}>{slide.accent}</Text>
        </Text>
        <Text style={s.body}>{slide.body}</Text>
        <TouchableOpacity accessibilityRole="button" style={s.shop} onPress={shop}>
          <Text style={s.shopText}>Shop as a guest</Text>
          <Ionicons name="arrow-forward" size={20} color={COLORS.emeraldDark} />
        </TouchableOpacity>
        <View style={s.actions}>
          <TouchableOpacity accessibilityRole="button" style={s.auth} onPress={() => navigate('auth-signin')}>
            <Text style={UI.actionText}>Sign in</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="button" style={s.auth} onPress={() => navigate('auth-signup')}>
            <Text style={UI.actionText}>Create account</Text>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
  );
}
const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.emeraldDark },
  header: {
    position: 'absolute',
    left: 22,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  skip: { ...UI.action, minHeight: 44, backgroundColor: 'rgba(5,46,37,0.74)', borderRadius: 24 },
  skipText: { ...UI.actionText, fontSize: 14 },
  copy: { marginTop: -25, paddingHorizontal: 22, width: '100%', maxWidth: 540, alignSelf: 'center' },
  pages: { flexDirection: 'row' },
  page: { width: 44, height: 44, justifyContent: 'center' },
  line: { height: 4, width: 37, borderRadius: 2, backgroundColor: COLORS.textSecondary },
  title: { color: COLORS.white, fontFamily: FONT.display, letterSpacing: -0.7 },
  body: { ...UI.body, color: COLORS.textOnDark, marginTop: 12, marginBottom: 22, fontSize: 15, lineHeight: 23 },
  shop: { ...UI.action, backgroundColor: COLORS.highlight, minHeight: 54 },
  shopText: { ...UI.actionText, color: COLORS.emeraldDark, fontSize: 16 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 12 },
  auth: {
    ...UI.action,
    paddingHorizontal: 6,
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.textSecondary,
    backgroundColor: 'transparent',
  },
}));
