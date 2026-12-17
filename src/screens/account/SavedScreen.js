import { useTheme } from '../../theme/Theme';
import React from 'react';
import { ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import ProductCard from '../../components/ProductCard';
import EmptyShopping from '../../components/EmptyShopping';

export default function SavedScreen() {
  const { COLORS, UI } = useTheme();
  const { savedProducts, toggleWishlist, isAuthenticated } = useApp();
  const { navigate, goBack, routeHistory } = useNavigation();
  return (
    <View style={{ flex: 1 }}>
      <View style={UI.topBar}>
        {routeHistory.length > 1 && (
          <TouchableOpacity
            accessibilityLabel="Go back"
            accessibilityRole="button"
            style={UI.iconButton}
            onPress={goBack}
          >
            <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
          </TouchableOpacity>
        )}
        <Text style={[UI.title, { flex: 1 }]} accessibilityRole="header">
          Saved
        </Text>
        <Text style={UI.label}>
          {savedProducts.length} {savedProducts.length === 1 ? 'item' : 'items'}
        </Text>
      </View>
      <ScrollView>
        {savedProducts.length ? (
          <>
            {!isAuthenticated && (
              <TouchableOpacity
                accessibilityRole="button"
                style={{ ...UI.action, margin: 16, marginBottom: 0, backgroundColor: COLORS.emeraldSubtle }}
                onPress={() => navigate('auth-signin')}
              >
                <Text style={UI.label}>Sign in to keep your saved items</Text>
                <Ionicons name="arrow-forward" size={17} color={COLORS.emeraldPrimary} />
              </TouchableOpacity>
            )}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', padding: 16, gap: 12 }}>
              {savedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  isWishlisted
                  onToggleWishlist={toggleWishlist}
                  onPress={(item) => navigate('product-detail', { productId: item.id, product: item })}
                />
              ))}
            </View>
          </>
        ) : (
          <EmptyShopping saved />
        )}
      </ScrollView>
    </View>
  );
}
