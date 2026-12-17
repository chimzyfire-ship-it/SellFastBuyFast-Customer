import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import ProductShelf from './ProductShelf';
import DepartmentStrip from './DepartmentStrip';

export default function EmptyShopping({ saved = false }) {
  const { COLORS, UI } = useTheme();
  const s = useStyles();
  const { recentlyViewed, liveProducts } = useApp();
  const { navigate } = useNavigation();
  return (
    <>
      <View style={s.message}>
        <View style={s.icon}>
          <Ionicons
            name={saved ? 'heart-outline' : 'bag-handle-outline'}
            size={36}
            color={COLORS.emeraldPrimary}
          />
        </View>
        <Text style={UI.heading}>{saved ? 'Save your favourites' : 'Your bag is empty'}</Text>
        <Text style={[UI.body, { textAlign: 'center' }]}>
          {saved
            ? 'Tap the heart on a product to find it here.'
            : 'Add products from one store to get started.'}
        </Text>
        <TouchableOpacity accessibilityRole="link" style={s.action} onPress={() => navigate('category')}>
          <Text style={UI.actionText}>Browse categories</Text>
          <Ionicons name="arrow-forward" size={18} color={COLORS.goldLight} />
        </TouchableOpacity>
      </View>
      <ProductShelf
        title={recentlyViewed.length ? 'Recently viewed' : 'Explore products'}
        products={recentlyViewed.length ? recentlyViewed : liveProducts}
        onSeeAll={() =>
          navigate('category', {
            categorySlug: 'all',
            view: 'listing',
            discoveryMode: recentlyViewed.length ? 'recently-viewed' : null,
          })
        }
      />
      <DepartmentStrip />
    </>
  );
}
const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  message: {
    alignItems: 'center',
    padding: 24,
    gap: 9,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderColor: COLORS.borderLight,
  },
  icon: {
    width: 74,
    height: 74,
    borderRadius: 37,
    backgroundColor: COLORS.goldLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 5,
  },
  action: { ...UI.action, marginTop: 10 },
}));
