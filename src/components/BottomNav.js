import React, { useCallback, useLayoutEffect, useRef } from 'react';
import { GlassView, isLiquidGlassAvailable } from 'expo-glass-effect';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  I18nManager,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Animated, {
  Easing,
  ReduceMotion,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { COLORS } from '../theme/colors';

const RAIL_INSET = 3;
const DIRECTION = I18nManager.isRTL ? -1 : 1;
const HAS_NATIVE_GLASS = isLiquidGlassAvailable();

const TABS = [
  { id: 'home', label: 'Home', iconOutline: 'home-outline', iconFilled: 'home' },
  { id: 'search', label: 'Search', iconOutline: 'search-outline', iconFilled: 'search' },
  { id: 'wishlist', label: 'Wishlist', iconOutline: 'heart-outline', iconFilled: 'heart' },
  { id: 'account', label: 'Account', iconOutline: 'person-outline', iconFilled: 'person' },
];

function stopsBetween(position, target) {
  const direction = Math.sign(target - position);
  if (!direction) return [];

  const stops = [];
  let nextStop = direction > 0 ? Math.floor(position) + 1 : Math.ceil(position) - 1;
  while (direction > 0 ? nextStop < target : nextStop > target) {
    stops.push(nextStop);
    nextStop += direction;
  }
  stops.push(target);
  return stops;
}

function travelToTab(position, target, millisecondsPerSlot) {
  const stops = stopsBetween(position, target);
  let previous = position;
  const segments = stops.map(stop => {
    const distance = Math.abs(stop - previous);
    previous = stop;
    return withTiming(stop, {
      duration: Math.max(52, Math.round(distance * millisecondsPerSlot)),
      easing: Easing.linear,
      reduceMotion: ReduceMotion.System,
    });
  });
  return segments.length ? withSequence(...segments) : target;
}

export default function BottomNav({ activeTab, onSelectTab, wishlistCount = 0 }) {
  const { bottom } = useSafeAreaInsets();
  const dockBottom = Math.max(16, Math.min(22, bottom / 3 + 7));
  const index = TABS.findIndex((tab) => tab.id === activeTab);
  const group = TABS.map((tab) => tab.id).join('/');
  const leading = useSharedValue(index);
  const trailing = useSharedValue(index);
  const destination = useSharedValue(index);
  const slotWidth = useSharedValue(0);
  const last = useRef({ group, index });

  const move = useCallback((next) => {
    const previous = last.current;
    if (previous.group === group && previous.index === next) return;
    last.current = { group, index: next };
    destination.set(next);

    if (previous.group !== group || previous.index < 0 || next < 0) {
      leading.set(next);
      trailing.set(next);
      return;
    }

    // The slower trailing edge keeps the highlight stretched as it zips across each tab.
    leading.set(travelToTab(leading.get(), next, 82));
    trailing.set(travelToTab(trailing.get(), next, 118));
  }, [destination, group, leading, trailing]);

  useLayoutEffect(() => {
    move(index);
  }, [index, move]);

  const bubbleStyle = useAnimatedStyle(() => {
    const front = leading.get();
    const back = trailing.get();
    const center = (front + back) / 2;
    const stretch = Math.min(Math.abs(front - back), 0.62);
    const remaining = Math.abs(destination.get() - center);
    const approach = Math.max(0, 1 - remaining / 0.44);
    const contact = Math.max(0, 1 - remaining / 0.12);
    const swell = (4 * approach * (1 - approach)) ** 2;
    const squash = (4 * contact * (1 - contact)) ** 2;

    return {
      opacity: slotWidth.get() > 0 && index >= 0 ? 1 : 0,
      transform: [
        { translateX: DIRECTION * slotWidth.get() * center },
        { scaleX: 1 + stretch * 1.15 + 0.045 * swell + 0.11 * squash },
        { scaleY: 1 - 0.055 * swell + 0.055 * squash },
      ],
    };
  });

  const tabRow = (
    <View
      style={styles.row}
      onLayout={(event) => {
        slotWidth.set(event.nativeEvent.layout.width / TABS.length);
      }}
    >
      <Animated.View
        pointerEvents="none"
        style={[
          styles.bubbleSlot,
          { width: `${100 / TABS.length}%` },
          bubbleStyle,
        ]}
      >
        <LinearGradient
          colors={[
            'rgba(255, 255, 255, 0.96)',
            'rgba(232, 202, 151, 0.54)',
            'rgba(198, 155, 86, 0.22)',
          ]}
          locations={[0, 0.52, 1]}
          style={styles.bubble}
        >
          <View pointerEvents="none" style={styles.bubbleShine} />
        </LinearGradient>
      </Animated.View>

      {TABS.map((tab, target) => {
        const selected = tab.id === activeTab;
        const badge = tab.id === 'wishlist' ? wishlistCount : 0;
        return (
          <Pressable
            key={tab.id}
            style={({ pressed }) => [styles.tab, pressed && styles.pressed]}
            accessibilityRole="tab"
            accessibilityLabel={badge > 0 ? `${tab.label}, ${badge} items` : tab.label}
            accessibilityState={{ selected }}
            onPress={() => {
              move(target);
              onSelectTab?.(tab.id);
            }}
          >
            <TabContent
              tab={tab}
              target={target}
              selected={selected}
              badge={badge}
              leading={leading}
              trailing={trailing}
            />
          </Pressable>
        );
      })}
    </View>
  );

  return (
    <View pointerEvents="box-none" style={[styles.dock, { bottom: dockBottom }]}>
      <View style={styles.railShadow}>
        {HAS_NATIVE_GLASS ? (
          <GlassView
            accessibilityRole="tablist"
            glassEffectStyle="regular"
            colorScheme="light"
            tintColor="rgba(249, 248, 243, 0.3)"
            isInteractive
            style={styles.rail}
          >
            {tabRow}
          </GlassView>
        ) : (
          <View style={[styles.rail, styles.fallbackRail]} accessibilityRole="tablist">
            <LinearGradient
              pointerEvents="none"
              colors={['rgba(255, 255, 255, 0.96)', 'rgba(249, 248, 243, 0.9)']}
              locations={[0, 1]}
              style={StyleSheet.absoluteFillObject}
            />
            {tabRow}
          </View>
        )}
      </View>
    </View>
  );
}

function TabContent({ tab, target, selected, badge, leading, trailing }) {
  const outlineStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(trailing.get() - target)),
  }));
  const filledStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(trailing.get() - target)),
  }));
  const motionStyle = useAnimatedStyle(() => {
    const front = leading.get();
    const back = trailing.get();
    const proximity = Math.max(0, 1 - Math.abs(front - target) / 0.55);
    const travelWave = Math.min(1, Math.abs(front - back) * 4.5);
    const lift = proximity * travelWave;
    return { transform: [{ translateY: -3 * lift }, { scale: 1 + 0.12 * lift }] };
  });
  const labelStyle = useAnimatedStyle(() => {
    const progress = Math.max(0, 1 - Math.abs(trailing.get() - target));
    return {
      color: interpolateColor(progress, [0, 1], [COLORS.textSecondary, COLORS.emeraldPrimary]),
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.content, motionStyle]}>
      <View style={styles.icon}>
        <Animated.View style={[styles.glyphLayer, outlineStyle]}>
          <Ionicons accessible={false} name={tab.iconOutline} size={23} color={COLORS.textSecondary} />
        </Animated.View>
        <Animated.View style={[styles.glyphLayer, filledStyle]}>
          <Ionicons accessible={false} name={tab.iconFilled} size={23} color={COLORS.emeraldPrimary} />
        </Animated.View>
        {badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </View>
      <Animated.Text style={[styles.label, labelStyle, selected && styles.selected]}>{tab.label}</Animated.Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    paddingHorizontal: 22,
    backgroundColor: 'transparent',
    alignItems: 'center',
    zIndex: 20,
  },
  railShadow: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    borderRadius: 34,
    backgroundColor: HAS_NATIVE_GLASS ? 'transparent' : 'rgba(249, 248, 243, 0.88)',
    shadowColor: COLORS.emeraldDark,
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 12,
  },
  rail: {
    position: 'relative',
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.72)',
    padding: RAIL_INSET,
    overflow: 'hidden',
    backgroundColor: 'rgba(249, 248, 243, 0.22)',
  },
  fallbackRail: {
    borderColor: 'rgba(227, 223, 213, 0.96)',
    backgroundColor: COLORS.background,
  },
  row: { flexDirection: 'row' },
  bubbleSlot: {
    position: 'absolute',
    start: 0,
    top: -RAIL_INSET,
    bottom: 0,
    paddingHorizontal: 2,
  },
  bubble: {
    flex: 1,
    borderRadius: 30,
    overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(255, 255, 255, 0.86)',
  },
  bubbleShine: {
    position: 'absolute',
    top: 0,
    left: 8,
    right: 8,
    height: 1,
    backgroundColor: 'rgba(255, 255, 255, 0.78)',
  },
  tab: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 3,
  },
  glyphLayer: { position: 'absolute' },
  icon: {
    position: 'relative',
    width: 27,
    height: 26,
    justifyContent: 'center',
    alignItems: 'center',
  },
  content: { alignItems: 'center', gap: 2 },
  pressed: { opacity: 0.78 },
  label: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    fontWeight: '500',
    letterSpacing: 0.1,
    textAlign: 'center',
  },
  selected: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '600',
  },
  badge: {
    position: 'absolute',
    top: -2,
    right: -8,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: COLORS.badgeRed,
    borderWidth: 1.5,
    borderColor: COLORS.background,
  },
  badgeText: {
    color: COLORS.white,
    fontSize: 8.5,
    fontWeight: '800',
    fontFamily: 'PlusJakartaSans-ExtraBold',
  },
});
