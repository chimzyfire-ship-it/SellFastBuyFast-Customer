import { themedSheet } from '../theme/Theme';
import Animated from 'react-native-reanimated';
import { useReducedMotion } from './AppModal';
import React from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';


export function SkeletonItem({ style }) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  return <Animated.View style={[styles.skeleton, style, !reduced && {
    animationName: { from: {opacity:0.55}, to: {opacity:1} }, animationDuration:850,
    animationTimingFunction:'ease-in-out', animationDirection:'alternate', animationIterationCount:'infinite',
  }]} accessible={false} />;
}

export function ProductCardSkeleton() {
  const styles = useStyles();
  const { width } = useWindowDimensions();
  const cardWidth = Math.floor((width - 44) / 2);
  return (
    <View style={[styles.cardContainer, { width: cardWidth }]}>
      <SkeletonItem style={styles.cardImage} />
      <SkeletonItem style={styles.cardTextTitle} />
      <SkeletonItem style={styles.cardTextPrice} />
    </View>
  );
}

export function HeroSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.heroContainer}>
      <SkeletonItem style={styles.heroImage} />
    </View>
  );
}

export function OrderCardSkeleton() {
  const styles = useStyles();
  return (
    <View style={styles.orderCard}>
      <View style={styles.orderRow}>
        <SkeletonItem style={{ width: 120, height: 16, borderRadius: 8 }} />
        <SkeletonItem style={{ width: 60, height: 20, borderRadius: 10 }} />
      </View>
      <SkeletonItem style={{ width: '80%', height: 14, borderRadius: 6, marginVertical: 12 }} />
      <View style={styles.orderRow}>
        <SkeletonItem style={{ width: 80, height: 14, borderRadius: 6 }} />
        <SkeletonItem style={{ width: 90, height: 18, borderRadius: 6 }} />
      </View>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  skeleton: {
    backgroundColor: COLORS.border,
  },
  cardContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  cardImage: {
    width: '100%',
    height: 140,
    borderRadius: 12,
  },
  cardTextTitle: {
    width: '85%',
    height: 14,
    borderRadius: 6,
  },
  cardTextPrice: {
    width: '50%',
    height: 16,
    borderRadius: 6,
  },
  heroContainer: {
    marginHorizontal: 20,
    marginTop: 14,
    height: 160,
    borderRadius: 20,
    overflow: 'hidden',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 12,
  },
  orderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
}));
