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
  variant = 'standard',
  onAddToBag,
}) {
  const { openModal } = useNavigation();
  const { width } = useWindowDimensions();
  const itemWidth = cardWidth || Math.floor((width - 54) / 2);
  const isCategoryCard = variant === 'category';
  const isUnavailable = product.inStock === false || Boolean(product.merchantVacationMode);
  const chooseOptions = product.variants?.length > 1;
  const priceVaries = chooseOptions && product.variants.some(item =>
    Number(item.availableQuantity) > 0 && Number(item.priceMinor) !== product.priceMinor);
  const price = priceVaries ? `From ${product.formattedPrice}` : product.formattedPrice;
  const rating = product.reviewCount > 0 && product.ratingAverage > 0
    ? `${Number(product.ratingAverage).toFixed(1)} (${product.reviewCount})` : '';
  const seller = product.merchant || product.brand || product.category || '';
  const label = isUnavailable ? (product.merchantVacationMode ? 'Store away' : 'Sold out') : seller;
  const action = isUnavailable ? 'Unavailable' : chooseOptions ? 'Choose options' : 'Add to bag';
  const imageSource = PRODUCT_ARCH_IMAGES[product.id] || (product.image ? { uri: product.image } : null);

  const handleLongPress = product.variants || !openModal
    ? undefined
    : () => openModal('product-quicklook', { product });

  return (
    <View style={{ width: itemWidth }}>
      <TouchableOpacity
        style={[styles.cardContainer, isCategoryCard && styles.categoryCardContainer, { width: itemWidth }]}
        activeOpacity={0.92}
        onPress={() => onPress && onPress(product)}
        onLongPress={handleLongPress}
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, ${price}, ${label}${rating ? ', verified rating ' + rating : ''}`}
        delayLongPress={380}
      >
        {/* Product Image on Clean Soft Neutral Surface */}
        <View style={[styles.imageContainer, isCategoryCard && styles.categoryImageContainer, { height: itemWidth - (isCategoryCard ? 18 : 22) }]}>
          {!imageSource ? <Ionicons name="image-outline" size={28} color="#7E827A" /> : <Image
            source={imageSource}
            style={styles.productImage}
            resizeMode="contain"
          />}
        </View>

        {/* Product Details */}
        <View style={styles.detailsContainer}>
          <Text style={[styles.kickerText, isCategoryCard && styles.categoryKickerText]} numberOfLines={1}>
            {label}
          </Text>
          <Text style={[styles.productName, isCategoryCard && styles.categoryProductName]} numberOfLines={2}>
            {product.name}
          </Text>
          <Text style={[styles.productPrice, isCategoryCard && styles.categoryProductPrice]}>
            {price}
          </Text>
          {!!rating && <Text style={styles.rating}><Ionicons name="star" size={12} color={COLORS.emeraldPrimary} /> {rating}</Text>}
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.wishlistButton, isCategoryCard && styles.categoryWishlistButton]}
        activeOpacity={0.75}
        accessibilityState={{ selected: Boolean(isWishlisted) }}
        onPress={() => onToggleWishlist?.(product)}
        hitSlop={6}
        accessibilityLabel={isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      >
        <WishlistIcon selected={isWishlisted} size={isCategoryCard ? 20 : 16} color="#2C302D" />
      </TouchableOpacity>
      {onAddToBag && (
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`${action}, ${product.name}`}
          accessibilityState={{ disabled: isUnavailable }}
          disabled={isUnavailable}
          style={[styles.addToBagButton, isUnavailable && styles.addToBagButtonDisabled]}
          activeOpacity={0.82}
          onPress={() => chooseOptions ? onPress(product) : onAddToBag(product)}
        >
          <Ionicons name={isUnavailable ? 'close-circle-outline' : chooseOptions ? 'options-outline' : 'bag-add-outline'} size={17} color={isUnavailable ? COLORS.textSecondary : COLORS.white} />
          <Text style={[styles.addToBagText, isUnavailable && styles.addToBagTextDisabled]}>
            {action}
          </Text>
        </TouchableOpacity>
      )}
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
  categoryCardContainer: {
    padding: 8,
    borderRadius: 12,
    borderColor: '#E5E5E2',
    shadowOpacity: 0.025,
    shadowRadius: 5,
    elevation: 1,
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
  categoryImageContainer: {
    borderRadius: 9,
    backgroundColor: '#F4F4F2',
    borderWidth: 1,
    borderColor: '#ECECE9',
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
    width: 36,
    height: 36,
    borderRadius: 18,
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
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: COLORS.emeraldPrimary,
    letterSpacing: 1.1,
    marginBottom: 3,
    textTransform: 'uppercase',
  },
  categoryKickerText: {
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 4,
    color: COLORS.emeraldPrimary,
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
  categoryProductName: {
    fontSize: 13,
    lineHeight: 17,
    minHeight: 34,
    marginBottom: 6,
  },
  rating: { color: COLORS.emeraldPrimary, fontSize: 12, marginTop: 4 },
  productPrice: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#0F382C',
  },
  categoryProductPrice: {
    fontSize: 16,
  },
  categoryWishlistButton: {
    top: 12,
    right: 12,
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  addToBagButton: {
    minHeight: 48,
    paddingHorizontal: 6,
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: COLORS.emeraldPrimary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  addToBagText: {
    flexShrink: 1,
    textAlign: 'center',
    color: COLORS.white,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
  addToBagButtonDisabled: {
    backgroundColor: '#E8E7E3',
  },
  addToBagTextDisabled: {
    color: COLORS.textSecondary,
  },
});
