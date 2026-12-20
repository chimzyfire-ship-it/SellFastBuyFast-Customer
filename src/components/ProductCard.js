import { themedSheet, useTheme } from '../theme/Theme';
import PressFeedback from './PressFeedback';
import React from 'react';
import { View, Text, StyleSheet, Image, Platform, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { productLayout } from './productLayout';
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
  horizontal = false,
  onAddToBag,
}) {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const [failed, setFailed] = React.useState(null);
  const { openModal } = useNavigation();
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const itemWidth = cardWidth || productLayout(width - left - right).cardWidth;

  const isUnavailable = product.inStock === false || Boolean(product.merchantVacationMode);
  const chooseOptions = product.variants?.length > 1;
  const priceVaries =
    chooseOptions &&
    product.variants.some(
      (item) => Number(item.availableQuantity) > 0 && Number(item.priceMinor) !== product.priceMinor,
    );
  const price = priceVaries ? `From ${product.formattedPrice}` : product.formattedPrice;
  const rating =
    product.reviewCount > 0 && product.ratingAverage > 0
      ? `${Number(product.ratingAverage).toFixed(1)} (${product.reviewCount})`
      : '';
  const seller = product.merchant || product.brand || product.category || '';
  const label = isUnavailable ? (product.merchantVacationMode ? 'Store away' : 'Sold out') : seller;
  const action = chooseOptions ? 'Choose options' : 'Add to bag';
  const imageSource = PRODUCT_ARCH_IMAGES[product.id] || (product.image ? { uri: product.image } : null);

  const handleLongPress = () => openModal('product-quicklook', { product, imageSource });

  const badge = isUnavailable
    ? label
    : product.discountPercent > 0
      ? '−' + product.discountPercent + '%'
      : null;
  return (
    <View style={[styles.card, { width: itemWidth }]}>
      <TouchableOpacity
        activeOpacity={0.84}
        onPress={() => onPress(product)}
        onLongPress={handleLongPress}
        accessibilityHint="Press and hold for a preview"
        accessibilityRole="button"
        accessibilityLabel={`${product.name}, ${price}, ${label}${rating ? ', verified rating ' + rating : ''}`}
        delayLongPress={380}
        style={[styles.content, horizontal && styles.row]}
      >
        <View style={[styles.photo, horizontal && styles.rowPhoto]}>
          {!horizontal && <View style={styles.photoHeader}>
            {badge && <Text style={[styles.badge, !isUnavailable && styles.sale]}>{badge}</Text>}
          </View>}
          <View style={styles.frame}>
          {imageSource && (!failed || failed !== product.image) ? (
            <Image onError={() => setFailed(product.image)} source={imageSource} style={styles.image} resizeMode="contain" />
          ) : (
            <Ionicons name="image-outline" size={28} color={COLORS.emeraldDark} />
          )}
          </View>
          <View pointerEvents="none" style={UI.photoShade} />
        </View>
        <View style={[styles.details, horizontal && styles.rowDetails]}>
          <Text style={[styles.name, horizontal && styles.rowName]} numberOfLines={2}>
            {product.name}
          </Text>
          {horizontal && badge && <Text style={[styles.badge, !isUnavailable && styles.sale]}>{badge}</Text>}
          <Text style={styles.price}>{price}</Text>
          {product.discountPercent > 0 && !isUnavailable && product.comparePriceMinor > product.priceMinor &&
            <Text style={[styles.rating, {textDecorationLine: 'line-through'}]}>₦{(product.comparePriceMinor / 100).toLocaleString('en-NG')}</Text>}
          {!!rating && (
            <Text style={styles.rating}>
              <Ionicons name="star" size={13} color={COLORS.goldAccent} /> {rating}
            </Text>
          )}
        </View>
      </TouchableOpacity>
      <TouchableOpacity
        accessibilityRole="button"
        style={styles.save}
        activeOpacity={0.75}
        accessibilityState={{ selected: Boolean(isWishlisted) }}
        aria-pressed={Boolean(isWishlisted)}
        onPress={() => onToggleWishlist?.(product)}
        accessibilityLabel={
          isWishlisted ? 'Remove ' + product.name + ' from wishlist' : 'Save ' + product.name + ' to wishlist'
        }
      >
        <View style={styles.heart}>
          <WishlistIcon selected={isWishlisted} color={COLORS.onPhotoButton} size={18} />
        </View>
      </TouchableOpacity>
      {onAddToBag && !isUnavailable && (
        <PressFeedback
          accessibilityRole="button"
          accessibilityLabel={action + ', ' + product.name}
          style={styles.add}
          onPress={() => (chooseOptions ? onPress(product) : onAddToBag(product))}
        >
          <Ionicons
            name={chooseOptions ? 'options-outline' : 'bag-add-outline'}
            size={16}
            color={COLORS.emeraldPrimary}
          />
          <Text style={[UI.label, { flexShrink: 1, textAlign: 'center' }]}>{action}</Text>
        </PressFeedback>
      )}
    </View>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface, borderRadius: 18, overflow: 'hidden',
    borderWidth: StyleSheet.hairlineWidth, borderColor: COLORS.borderLight,
    ...Platform.select({ web: { scrollSnapAlign: 'start' } }),
  },
  content: { flexGrow: 1 },
  row: { flexDirection: 'row', alignItems: 'center', padding: 9 },
  rowPhoto: { width: '34%', maxWidth: 128, borderRadius: 14, overflow: 'hidden' },
  rowDetails: { flex: 1, paddingVertical: 8, paddingRight: 0 },
  rowName: { minHeight: 0, marginRight: 32 },
  photo: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: 6,
    backgroundColor: COLORS.white,
  },
  photoHeader: {
    width: '100%', minHeight: 42, justifyContent: 'center',
    paddingLeft: 10, paddingRight: 46, paddingVertical: 6, zIndex: 1,
  },
  frame: { width: '96%', maxWidth: 260, aspectRatio: 1, alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%' },
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    overflow: 'hidden',
    fontFamily: FONT.bold,
    fontSize: 11,
    color: COLORS.white,
    backgroundColor: 'rgba(35,48,44,0.88)',
  },
  sale: { color: COLORS.onGold, backgroundColor: COLORS.goldLight },
  details: { paddingHorizontal: 11, paddingVertical: 10, gap: 4, flexGrow: 1 },
  name: { color: COLORS.textPrimary, fontFamily: FONT.medium, fontSize: 14, lineHeight: 19, minHeight: 38 },
  price: { fontFamily: FONT.bold, letterSpacing: -0.35, fontSize: 17, color: COLORS.textPrimary },
  rating: { fontFamily: FONT.semi, fontSize: 12, color: COLORS.textSecondary },
  save: {
    position: 'absolute',
    top: 0,
    right: 0,
    width: 46,
    height: 46,
    justifyContent: 'center',
    alignItems: 'center',
  },
  heart: { backgroundColor: COLORS.photoButton, borderRadius: 16, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' },
  add: {
    ...UI.action,
    backgroundColor: COLORS.emeraldSubtle,
    minHeight: 44,
    margin: 9,
    marginTop: 0,
    paddingHorizontal: 5,
    borderRadius: 14,
    gap: 5,
  },
}));
