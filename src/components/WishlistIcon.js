import { useTheme } from '../theme/Theme';
import React from 'react';
import { StyleSheet, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { useReducedMotion } from './AppModal';

export default function WishlistIcon({ selected, size, color: tint }) {
  const { COLORS } = useTheme();
  const color = tint || COLORS.emeraldPrimary;
  const reduced = useReducedMotion();
  if (reduced) {
    return <Ionicons name={selected ? 'heart' : 'heart-outline'} size={size}
      color={selected ? COLORS.badgeRed : color} />;
  }
  return (
    <View style={{ width: size, height: size }} accessible={false} pointerEvents="none">
      <Animated.View style={[styles.icon, { opacity: selected ? 0 : 1 }]}>
        <Ionicons name="heart-outline" size={size} color={color} />
      </Animated.View>
      <Animated.View style={[styles.icon, { opacity: selected ? 1 : 0, transform:[{scale:selected ? 1 : 0.92}] }]}>
        <Ionicons name="heart" size={size} color={COLORS.badgeRed} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  icon: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    transitionProperty: ['opacity','transform'],
    transitionDuration: 120,
    transitionTimingFunction: 'ease-out',
  },
});
