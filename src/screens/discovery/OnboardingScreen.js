import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Image,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useReducedMotion } from '../../components/AppModal';
import { useNavigation } from '../../navigation/NavigationContext';

const BRAND_GREEN = '#003B29';
const DEEP_GREEN = '#00291D';
const BRAND_GOLD = '#FFB900';

const SLIDES = [
  {
    id: '1',
    kicker: 'CURATED FOR EVERYDAY SHOPPING',
    title: 'Shop Great Finds\nAll in One Place',
    description: 'Browse approved listings across electronics, fashion, beauty, and more from active marketplace merchants.',
    image: require('../../../assets/onboarding-shopping-hero.jpg'),
    imageDescription: 'Woman browsing a marketplace on her phone at home',
  },
  {
    id: '2',
    kicker: 'SECURE & RELIABLE PAYMENTS',
    title: 'Choose How\nYou Want to Pay',
    description: 'Pay by card or bank transfer. Fast, secure and hassle-free.',
    image: require('../../../assets/onboarding-payments-hero.jpg'),
    imageDescription: 'Customer viewing a successful payment on a phone',
  },
  {
    id: '3',
    kicker: 'DELIVERY UPDATES',
    title: 'Follow Your Order\nAlong the Way',
    description: 'See delivery options for supported locations and follow tracking updates when they are available.',
    image: require('../../../assets/onboarding-slide3.jpg'),
    imageDescription: 'Courier handing a parcel to a customer at home',
  },
];

export default function OnboardingScreen() {
  const windowSize = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const { navigate, reset } = useNavigation();
  const [pageSize, setPageSize] = useState(null);
  const [footerHeight, setFooterHeight] = useState(148);
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef(null);
  const activeIndexRef = useRef(0);

  const width = pageSize?.width || windowSize.width;
  const height = pageSize?.height || windowSize.height;
  const logoTop = Math.max(insets.top + 10, Platform.OS === 'ios' ? 60 : 48);

  const handlePageLayout = ({ nativeEvent: { layout } }) => {
    if (layout.width <= 0 || layout.height <= 0) return;
    setPageSize((current) => {
      if (
        current &&
        Math.abs(current.width - layout.width) < 1 &&
        Math.abs(current.height - layout.height) < 1
      ) {
        return current;
      }
      return { width: layout.width, height: layout.height };
    });
  };

  const handleFooterLayout = ({ nativeEvent: { layout } }) => {
    setFooterHeight((current) =>
      Math.abs(current - layout.height) < 1 ? current : layout.height,
    );
  };

  const handlePageSettled = (event) => {
    const slideIndex = Math.round(event.nativeEvent.contentOffset.x / width);
    if (slideIndex >= 0 && slideIndex < SLIDES.length) {
      activeIndexRef.current = slideIndex;
      setActiveIndex(slideIndex);
    }
  };

  useEffect(() => {
    if (!pageSize) return;
    flatListRef.current?.scrollToOffset({
      offset: activeIndexRef.current * width,
      animated: false,
    });
  }, [pageSize, width]);

  const handleSkip = () => reset('home');

  const scrollToSlide = (index) => {
    flatListRef.current?.scrollToOffset({
      offset: index * width,
      animated: !reducedMotion,
    });
    activeIndexRef.current = index;
    setActiveIndex(index);
  };

  const renderSlideItem = ({ item }) => {
    const isShoppingSlide = item.id === '1';
    const isPaymentSlide = item.id === '2';
    const copyTop = isShoppingSlide ? height * 0.34 : height * 0.44;
    const copyBottom = footerHeight + insets.bottom + (isShoppingSlide ? 28 : 22);

    return (
      <View style={[styles.slideItem, { width, height }]}>
        <Image
          source={item.image}
          style={[styles.fullScreenImage, { width, height }]}
          resizeMode="cover"
          fadeDuration={0}
          accessible
          accessibilityLabel={item.imageDescription}
        />

        <LinearGradient
          colors={[
            'rgba(0, 45, 32, 0)',
            'rgba(0, 45, 32, 0.03)',
            'rgba(0, 45, 32, 0.2)',
            'rgba(0, 45, 32, 0.56)',
            'rgba(0, 45, 32, 0.9)',
            DEEP_GREEN,
          ]}
          locations={[0, 0.12, 0.31, 0.53, 0.78, 1]}
          pointerEvents="none"
          style={[styles.gradientOverlay, { height: height * 0.62 }]}
        />

        <View
          pointerEvents="none"
          style={[
            styles.textContent,
            isShoppingSlide && styles.shoppingTextContent,
            !isShoppingSlide && styles.centeredTextContent,
            isPaymentSlide && styles.paymentTextContent,
            { top: copyTop, bottom: copyBottom },
          ]}
        >
          <Text
            style={[
              styles.kickerText,
              isShoppingSlide ? styles.shoppingKicker : styles.outlinedKicker,
            ]}
          >
            {item.kicker}
          </Text>

          {isShoppingSlide ? (
            <Text style={[styles.titleText, styles.shoppingTitle]}>
              Shop Great Finds{'\n'}
              <Text style={styles.shoppingTitleAccent}>All in One Place</Text>
            </Text>
          ) : isPaymentSlide ? (
            <Text style={[styles.titleText, styles.paymentTitle]}>
              Choose How{'\n'}You Want to <Text style={styles.paymentTitleAccent}>Pay</Text>
            </Text>
          ) : (
            <Text style={[styles.titleText, styles.deliveryTitle]}>{item.title}</Text>
          )}

          {isShoppingSlide && <View style={styles.shoppingTitleUnderline} />}

          <Text
            style={[
              styles.descriptionText,
              isShoppingSlide ? styles.shoppingDescription : styles.centeredDescription,
            ]}
          >
            {item.description}
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <FlatList
        ref={flatListRef}
        data={SLIDES}
        renderItem={renderSlideItem}
        keyExtractor={(item) => item.id}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        bounces={false}
        onLayout={handlePageLayout}
        onMomentumScrollEnd={handlePageSettled}
        decelerationRate="fast"
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={3}
        removeClippedSubviews={false}
        getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        style={styles.flatList}
        accessibilityLabel="Welcome introduction"
      />

      <TouchableOpacity
        onPress={handleSkip}
        style={[styles.skipBtn, { top: insets.top + 8 }]}
        activeOpacity={0.75}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        accessibilityRole="button"
        accessibilityLabel="Skip introduction"
      >
        <Text style={[styles.skipText, activeIndex === 0 && styles.skipTextDark]}>Skip</Text>
        <Ionicons
          name="chevron-forward"
          size={15}
          color={activeIndex === 0 ? BRAND_GREEN : '#FFFFFF'}
        />
      </TouchableOpacity>

      <View
        style={[styles.floatingHeroLogoContainer, { top: logoTop }]}
        pointerEvents="none"
      >
        <Image
          source={require('../../../assets/sellfastbuyfast-logo.png')}
          style={styles.heroLogo}
          resizeMode="contain"
          accessible
          accessibilityLabel="SellFastBuyFast"
        />
      </View>

      <View
        style={[styles.floatingFooterContainer, { bottom: insets.bottom + 12 }]}
        pointerEvents="box-none"
        onLayout={handleFooterLayout}
      >
        <View style={styles.paginationRow} accessibilityRole="tablist" accessibilityLabel="Introduction pages">
          {SLIDES.map((_, idx) => (
            <TouchableOpacity
              key={idx}
              accessibilityLabel={`Go to introduction slide ${idx + 1}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: idx === activeIndex }}
              onPress={() => scrollToSlide(idx)}
              style={styles.dotTapTarget}
            >
              <View
                style={[styles.dot, idx === activeIndex ? styles.dotActive : styles.dotInactive]}
              />
            </TouchableOpacity>
          ))}
        </View>

        <TouchableOpacity
          style={styles.primaryBtnPill}
          activeOpacity={0.9}
          onPress={() => navigate('auth-signup')}
          accessibilityRole="button"
          accessibilityLabel="Create Free Account"
        >
          <Text style={styles.primaryBtnText}>Create Free Account</Text>
          <View style={styles.btnIconBadge}>
            <Ionicons name="arrow-forward" size={18} color={BRAND_GOLD} />
          </View>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryBtnPill}
          activeOpacity={0.82}
          onPress={() => navigate('auth-signin')}
          accessibilityRole="button"
          accessibilityLabel="Sign In to Account"
        >
          <Text style={styles.secondaryBtnText}>Sign In to Account</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DEEP_GREEN,
  },
  flatList: {
    flex: 1,
    width: '100%',
  },
  slideItem: {
    position: 'relative',
  },
  fullScreenImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  gradientOverlay: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  textContent: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  shoppingTextContent: {
    alignItems: 'flex-start',
    paddingRight: 58,
  },
  centeredTextContent: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  paymentTextContent: {
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  kickerText: {
    overflow: 'hidden',
    borderRadius: 24,
    paddingHorizontal: 13,
    paddingVertical: 6,
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    textTransform: 'uppercase',
    marginBottom: 12,
    textAlign: 'center',
  },
  shoppingKicker: {
    color: BRAND_GREEN,
    backgroundColor: '#FFF7E9',
    letterSpacing: 0.45,
  },
  outlinedKicker: {
    color: BRAND_GOLD,
    backgroundColor: 'rgba(0, 36, 25, 0.28)',
    borderColor: BRAND_GOLD,
    borderWidth: 1,
    letterSpacing: 0.9,
  },
  titleText: {
    marginBottom: 10,
    color: '#FFFFFF',
    fontFamily: 'PlayfairDisplay-Bold',
    fontSize: 34,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 40,
    letterSpacing: -0.55,
    textShadowColor: 'rgba(0, 0, 0, 0.35)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 5,
  },
  shoppingTitle: {
    width: '100%',
    marginBottom: 0,
    color: BRAND_GREEN,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontSize: 28,
    fontWeight: '800',
    lineHeight: 34,
    letterSpacing: -0.85,
    textAlign: 'left',
    textShadowColor: 'transparent',
    textShadowRadius: 0,
  },
  shoppingTitleAccent: {
    color: BRAND_GOLD,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
  },
  shoppingTitleUnderline: {
    width: 116,
    height: 3,
    marginTop: 5,
    marginBottom: 12,
    borderRadius: 2,
    backgroundColor: BRAND_GOLD,
    transform: [{ rotate: '-2deg' }],
  },
  paymentTitle: {
    maxWidth: '100%',
    marginBottom: 12,
  },
  paymentTitleAccent: {
    color: BRAND_GOLD,
    fontStyle: 'italic',
  },
  deliveryTitle: {
    marginBottom: 10,
  },
  descriptionText: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Medium',
    lineHeight: 21,
  },
  shoppingDescription: {
    width: '100%',
    color: '#103D2F',
    textAlign: 'left',
    paddingHorizontal: 0,
  },
  centeredDescription: {
    color: 'rgba(255, 255, 255, 0.92)',
    textAlign: 'center',
    paddingHorizontal: 6,
    textShadowColor: 'rgba(0, 0, 0, 0.32)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  floatingHeroLogoContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 20,
  },
  heroLogo: {
    height: 60,
    width: 248,
  },
  skipBtn: {
    position: 'absolute',
    right: 18,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 6,
    paddingHorizontal: 8,
    zIndex: 30,
  },
  skipText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    textShadowColor: 'rgba(0, 0, 0, 0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  skipTextDark: {
    color: BRAND_GREEN,
    textShadowColor: 'transparent',
    textShadowRadius: 0,
  },
  floatingFooterContainer: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 22,
    gap: 10,
    zIndex: 20,
  },
  paginationRow: {
    minHeight: 44,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 0,
    marginBottom: 2,
  },
  dotTapTarget: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: {
    height: 8,
    borderRadius: 5,
  },
  dotActive: {
    width: 28,
    backgroundColor: BRAND_GOLD,
  },
  dotInactive: {
    width: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.42)',
  },
  primaryBtnPill: {
    minHeight: 56,
    borderRadius: 30,
    backgroundColor: BRAND_GOLD,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.22,
    shadowRadius: 10,
    elevation: 5,
  },
  primaryBtnText: {
    color: BRAND_GREEN,
    fontSize: 17,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    letterSpacing: -0.2,
    includeFontPadding: false,
    textAlignVertical: 'center',
  },
  btnIconBadge: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: BRAND_GREEN,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnPill: {
    minHeight: 52,
    borderRadius: 28,
    backgroundColor: 'rgba(0, 25, 18, 0.16)',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-SemiBold',
    fontWeight: '600',
  },
});
