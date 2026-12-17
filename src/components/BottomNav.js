import { themedSheet, useTheme } from '../theme/Theme';
import Animated, { ZoomIn, ReduceMotion } from 'react-native-reanimated';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';

const tabs = [
  ['home', 'Home', 'home'],
  ['category', 'Categories', 'grid'],
  ['bag', 'Bag', 'bag-handle'],
  ['wishlist', 'Saved', 'heart'],
  ['account', 'Profile', 'person'],
];

export default function BottomNav({ activeTab, onSelectTab, wishlistCount, cartCount }) {
  const { COLORS } = useTheme();
  const s = useStyles();
  return (
    <View accessibilityRole="tablist" style={s.bar}>
      {tabs.map(([id, name, icon]) => {
        const selected = id === activeTab;
        const count = id === 'bag' ? cartCount : id === 'wishlist' ? wishlistCount : 0;
        const color = selected ? COLORS.emeraldPrimary : COLORS.textSecondary;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            accessibilityLabel={count ? name + ', ' + count + ' items' : name}
            onPress={() => onSelectTab(id)}
            style={({ pressed }) => [s.tab, id === 'category' && { flex: 1.23 }, pressed && { opacity: 0.6 }]}
          >
            <View style={[s.icon, selected && s.active]}>
              <Ionicons
                name={selected ? icon : icon + '-outline'}
                size={21}
                color={selected ? COLORS.white : color}
              />
              {count > 0 && <Animated.Text key={count} entering={ZoomIn.duration(140).reduceMotion(ReduceMotion.System)}
                style={s.badge}>{count > 99 ? '99+' : count}</Animated.Text>}
            </View>
            <Text style={[s.name, { color }, selected && { fontFamily: FONT.heavy }]}>{name}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderColor: COLORS.borderLight,
    paddingVertical: 5,
  },
  tab: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, minHeight: 54 },
  icon: { height: 31, width: 46, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  active: { backgroundColor: COLORS.brand },
  name: { fontSize: 11, fontFamily: FONT.semi, textAlign: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    right: -3,
    minWidth: 18,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: COLORS.highlight,
    color: COLORS.emeraldDark,
    textAlign: 'center',
    fontSize: 10,
    lineHeight: 18,
    fontFamily: FONT.heavy,
  },
}));
