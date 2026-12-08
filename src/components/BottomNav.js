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
  ReduceMotion,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { COLORS } from '../theme/colors';

const RAIL_INSET = 3;
const MAX_DOCK_LOWERING = 6;
const DIRECTION = I18nManager.isRTL ? -1 : 1;
const HAS_NATIVE_GLASS = isLiquidGlassAvailable();

const TABS = [
  { id: 'home', label: 'Home', iconOutline: 'home-outline', iconFilled: 'home' },
  { id: 'search', label: 'Search', iconOutline: 'search-outline', iconFilled: 'search' },
  { id: 'wishlist', label: 'Wishlist', iconOutline: 'heart-outline', iconFilled: 'heart' },
  { id: 'account', label: 'Account', iconOutline: 'person-outline', iconFilled: 'person' },
];

export default function BottomNav({ activeTab, onSelectTab, wishlistCount = 0 }) {
  const { bottom } = useSafeAreaInsets();
  const dockOffset = Math.min(MAX_DOCK_LOWERING, bottom / 4);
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

    // The slower second spring gives the active highlight its soft, elastic edge.
    const distance = Math.abs(next - previous.index);
    const duration = 395 + 65 * (distance - 1);
    leading.set(withSpring(next, {
      duration,
      dampingRatio: 1,
      overshootClamping: true,
      reduceMotion: ReduceMotion.System,
    }));
    trailing.set(withSpring(next, {
      duration: duration + 105,
      dampingRatio: 1,
      overshootClamping: true,
      reduceMotion: ReduceMotion.System,
    }));
  }, [destination, group, leading, trailing]);

  useLayoutEffect(() => {
    move(index);
  }, [index, move]);

  const bubbleStyle = useAnimatedStyle(() => {
    const front = leading.get();
    const back = trailing.get();
    const center = (front + back) / 2;
    const stretch = Math.min(Math.abs(front - back), 0.42);
    const remaining = Math.abs(destination.get() - center);
    const approach = Math.max(0, 1 - remaining / 0.44);
    const contact = Math.max(0, 1 - remaining / 0.12);
    const swell = (4 * approach * (1 - approach)) ** 2;
    const squash = (4 * contact * (1 - contact)) ** 2;

    return {
      opacity: slotWidth.get() > 0 && index >= 0 ? 1 : 0,
      transform: [
        { translateX: DIRECTION * slotWidth.get() * center },
        { scaleX: 1 + stretch * 0.72 + 0.035 * swell + 0.075 * squash },
      ],
    };
  });

  return (
    <View style={[styles.dock, { marginBottom: -dockOffset }]}>
      <View style={styles.railShadow}>
        <View style={styles.rail} accessibilityRole="tablist">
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
              {HAS_NATIVE_GLASS ? (
                <GlassView
                  glassEffectStyle="clear"
                  colorScheme="light"
                  tintColor="rgba(232, 202, 151, 0.2)"
                  style={styles.bubble}
                />
              ) : (
                <View style={[styles.bubble, styles.fallbackBubble]}>
                  <LinearGradient
                    pointerEvents="none"
                    colors={[
                      'rgba(255, 255, 255, 0.94)',
                      'rgba(232, 202, 151, 0.38)',
                      'rgba(198, 155, 86, 0.14)',
                    ]}
                    locations={[0, 0.48, 1]}
                    style={StyleSheet.absoluteFillObject}
                  />
                </View>
              )}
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
        </View>
      </View>
    </View>
  );
}

function TabContent({ tab, target, selected, badge, leading, trailing }) {
  const color = selected ? COLORS.emeraldPrimary : COLORS.textSecondary;
  const outlineStyle = useAnimatedStyle(() => ({
    opacity: Math.min(1, Math.abs(trailing.get() - target)),
  }));
  const filledStyle = useAnimatedStyle(() => ({
    opacity: Math.max(0, 1 - Math.abs(trailing.get() - target)),
  }));
  const motionStyle = useAnimatedStyle(() => {
    const front = leading.get();
    const back = trailing.get();
    const proximity = Math.max(0, 1 - Math.abs(front - target));
    const lift = proximity * Math.min(1, Math.abs(front - back) * 4);
    return { transform: [{ translateY: -1.5 * lift }, { scale: 1 + 0.12 * lift }] };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.content, motionStyle]}>
      <View style={styles.icon}>
        <Animated.View style={[styles.glyphLayer, outlineStyle]}>
          <Ionicons accessible={false} name={tab.iconOutline} size={23} color={color} />
        </Animated.View>
        <Animated.View style={[styles.glyphLayer, filledStyle]}>
          <Ionicons accessible={false} name={tab.iconFilled} size={23} color={color} />
        </Animated.View>
        {badge > 0 && (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{badge > 99 ? '99+' : badge}</Text>
          </View>
        )}
      </View>
      <Text style={[styles.label, { color }, selected && styles.selected]}>{tab.label}</Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dock: {
    paddingTop: 2,
    paddingHorizontal: 12,
    paddingBottom: 0,
    backgroundColor: 'transparent',
  },
  railShadow: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
    borderRadius: 34,
    backgroundColor: COLORS.background,
    shadowColor: COLORS.emeraldDark,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 8,
  },
  rail: {
    borderRadius: 34,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(227, 223, 213, 0.96)',
    padding: RAIL_INSET,
    overflow: 'hidden',
    backgroundColor: 'rgba(249, 248, 243, 0.96)',
  },
  row: { flexDirection: 'row' },
  bubbleSlot: {
    position: 'absolute',
    start: 0,
    top: -RAIL_INSET,
    bottom: 0,
    paddingHorizontal: 2,
  },
  bubble: { flex: 1, borderRadius: 30, overflow: 'hidden' },
  fallbackBubble: {
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(158, 122, 61, 0.28)',
    borderTopWidth: 0,
    backgroundColor: 'rgba(232, 202, 151, 0.32)',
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
