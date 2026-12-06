import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  Image,
  TouchableOpacity,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';
import WishlistIcon from './WishlistIcon';
import { useNavigation } from '../navigation/NavigationContext';

const PRODUCT_ARCH_IMAGES = {
  p1: require('../../assets/product-smartwatch-arch.jpg'),
  p2: require('../../assets/product-sneakers-arch.jpg'),
  p3: require('../../assets/product-perfume-arch.jpg'),
  p4: require('../../assets/product-handbag-arch.jpg'),
};

export default function ProductCard({
  product,
  isWishlisted,
  onToggleWishlist,
  onPress,
  cardWidth,
}) {
  const { openModal } = useNavigation();
  const { width } = useWindowDimensions();
  const itemWidth = cardWidth || Math.floor((width - 54) / 2);
  const imageSource = PRODUCT_ARCH_IMAGES[product.id] || (product.image ? { uri: product.image } : null);

  const handleLongPress = product.variants || !openModal
    ? undefined
    : () => openModal('product-quicklook', { product });

  return (
    <View style={{ width: itemWidth }}>
      <TouchableOpacity
        style={[styles.cardContainer, { width: itemWidth }]}
        activeOpacity={0.92}
        onPress={() => onPress && onPress(product)}
        onLongPress={handleLongPress}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, ${product.formattedPrice}`}
        delayLongPress={380}
      >
        {/* Product Image on Clean Soft Neutral Surface */}
        <View style={[styles.imageContainer, { height: itemWidth - 20 }]}>
          {!imageSource ? <Ionicons name="image-outline" size={28} color="#7E827A" /> : <Image
            source={imageSource}
            style={styles.productImage}
            resizeMode="cover"
          />}
        </View>

        {/* Product Details */}
        <View style={styles.detailsContainer}>
          <Text style={styles.kickerText}>
            {(product.category || product.badge || 'EXCLUSIVE').toUpperCase()}
          </Text>
          <Text style={styles.productName} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={styles.productPrice}>
            {product.formattedPrice}
          </Text>
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.wishlistButton}
        activeOpacity={0.75}
        accessibilityState={{ selected: Boolean(isWishlisted) }}
        onPress={() => onToggleWishlist?.(product)}
        hitSlop={6}
        accessibilityLabel={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      >
        <WishlistIcon selected={isWishlisted} size={16} color="#2C302D" />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  cardContainer: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 10,
    borderWidth: 1,
    borderColor: '#ECE8E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  imageContainer: {
    width: '100%',
    backgroundColor: '#F5F3ED',
    borderRadius: 16,
    position: 'relative',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  productImage: {
    width: '100%',
    height: '100%',
    borderRadius: 16,
  },
  wishlistButton: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 4,
    elevation: 2,
  },
  detailsContainer: {
    marginTop: 8,
    paddingHorizontal: 2,
  },
  kickerText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#C69B56',
    letterSpacing: 1.1,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  productName: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-SemiBold',
    fontWeight: '600',
    color: '#1A1D1A',
    lineHeight: 17,
    marginBottom: 4,
    minHeight: 34,
  },
  productPrice: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#0F382C',
  },
});
