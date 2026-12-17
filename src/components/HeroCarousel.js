import { themedSheet, useTheme } from '../theme/Theme';
import React, { useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  ScrollView,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";


import { useReducedMotion } from "./AppModal";

const CARD_GAP = 12;

export default function HeroCarousel({ onCtaPress, campaigns = [] }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const cardWidth = Math.max(1, width - 40);
  const step = cardWidth + CARD_GAP;
  const reducedMotion = useReducedMotion();
  const [activeIndex, setActiveIndex] = useState(0);
  const scrollViewRef = useRef(null);
  const slides = campaigns.map((c) => ({
    ...c,
    subtitle: "FEATURED",
    description: "Explore this collection from our marketplace.",
    buttonText: "Explore",
    image: c.imageUrl,
  }));

  const current = Math.min(activeIndex, slides.length - 1);
  const showSlide = index => {
    setActiveIndex(index);
    scrollViewRef.current?.scrollTo({ x: index * step, animated: !reducedMotion });
  };

  const handleScroll = (event) => {
    const contentOffsetX = event.nativeEvent.contentOffset.x;
    const index = Math.round(contentOffsetX / step);
    if (index !== activeIndex && index >= 0 && index < slides.length) {
      setActiveIndex(index);
    }
  };

  if (!slides.length) return null;
  return (
    <View style={styles.outerContainer}>
      <ScrollView
        ref={scrollViewRef}
        horizontal
        bounces={slides.length > 1}
        showsHorizontalScrollIndicator={false}
        onScroll={handleScroll}
        scrollEventThrottle={64}
        decelerationRate="fast"
        snapToInterval={step}
        snapToAlignment="start"
        contentContainerStyle={styles.scrollContent}
      >
        {slides.map((slide) => (
          <View key={slide.id} style={[styles.card, { width: cardWidth }]}>
            {/* Left Content Area */}
            <View style={styles.contentContainer}>
              <Text style={styles.subtitle}>{slide.subtitle}</Text>
              <Text style={styles.title} numberOfLines={2}>
                {slide.title}
              </Text>
              <Text style={styles.description} numberOfLines={2}>
                {slide.description}
              </Text>

              <TouchableOpacity
                style={styles.ctaButtonPill}
                activeOpacity={0.88}
                accessibilityRole="button"
                accessibilityLabel={`Explore ${slide.title}`}
                onPress={() => onCtaPress && onCtaPress(slide)}
              >
                <Text style={styles.buttonText}>{slide.buttonText}</Text>
                <View style={styles.btnIconBadge}>
                  <Ionicons
                    name="chevron-forward"
                    size={13}
                    color={COLORS.white}
                  />
                </View>
              </TouchableOpacity>
            </View>

            {/* Right Image Container */}
            <View style={styles.imageContainer}>
              <Image
                source={
                  typeof slide.image === "string"
                    ? { uri: slide.image }
                    : slide.image
                }
                style={styles.heroImage}
                resizeMode="cover"
                accessibilityLabel={slide.altText}
              />
            </View>
          </View>
        ))}
      </ScrollView>

      {slides.length > 1 && <View style={styles.pagination}>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Previous promotion" disabled={current === 0}
          style={[styles.pageButton, current === 0 && styles.disabled]} onPress={() => showSlide(current - 1)}>
          <Ionicons name="chevron-back" size={18} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
        <Text style={styles.pageCount} accessibilityLiveRegion="polite">{current + 1} of {slides.length}</Text>
        <TouchableOpacity accessibilityRole="button" accessibilityLabel="Next promotion" disabled={current === slides.length - 1}
          style={[styles.pageButton, current === slides.length - 1 && styles.disabled]} onPress={() => showSlide(current + 1)}>
          <Ionicons name="chevron-forward" size={18} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
      </View>}
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  outerContainer: {
    marginVertical: 4,
  },
  scrollContent: {
    paddingHorizontal: 20,
    gap: CARD_GAP,
  },
  card: {
    minHeight: 200,
    backgroundColor: COLORS.borderLight,
    borderRadius: 24,
    flexDirection: "row",
    overflow: "hidden",
    position: "relative",
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  contentContainer: {
    flex: 1.15,
    paddingLeft: 18,
    paddingRight: 6,
    paddingVertical: 18,
    justifyContent: "center",
    zIndex: 2,
  },
  subtitle: {
    fontSize: 10,
    fontWeight: "800",
    fontFamily: "PlusJakartaSans-ExtraBold",
    color: COLORS.goldAccent,
    letterSpacing: 1.2,
    textTransform: "uppercase",
    marginBottom: 4,
  },
  title: {
    fontSize: 23,
    lineHeight: 27,
    fontFamily: "PlayfairDisplay-Bold",
    fontWeight: "700",
    color: COLORS.emeraldPrimary,
    marginBottom: 6,
    letterSpacing: -0.3,
  },
  description: {
    fontSize: 11,
    lineHeight: 15,
    fontFamily: "PlusJakartaSans-Medium",
    color: COLORS.textSecondary,
    marginBottom: 12,
  },
  ctaButtonPill: {
    backgroundColor: COLORS.brand,
    minHeight: 48,
    paddingVertical: 6,
    paddingLeft: 14,
    paddingRight: 6,
    borderRadius: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 3,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Bold",
    fontWeight: "700",
    letterSpacing: 0.2,
    includeFontPadding: false,
    textAlignVertical: "center",
  },
  btnIconBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.goldAccent,
    alignItems: "center",
    justifyContent: "center",
  },
  imageContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  heroImage: {
    width: "100%",
    height: "100%",
  },
  pagination: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 10,
    marginBottom: 4,
    gap: 6,
  },
  pageButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center", borderRadius: 24, backgroundColor: COLORS.background },
  pageCount: { color: COLORS.emeraldPrimary, paddingHorizontal: 8 },
  disabled: { opacity: 0.4 },
}));
