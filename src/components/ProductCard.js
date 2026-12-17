import { themedSheet, useTheme } from '../theme/Theme';
import PressFeedback from './PressFeedback';
import React from 'react';
import { View, Text, StyleSheet, Image, TouchableOpacity, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';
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

  onAddToBag,
}) {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const [failed, setFailed] = React.useState(null);
  const { openModal } = useNavigation();
  const { width } = useWindowDimensions();
  const itemWidth = cardWidth || Math.floor((width - 44) / 2);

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
        style={{ flexGrow: 1 }}
      >
        <View style={styles.photo}>
          {imageSource && (!failed || failed !== product.image) ? (
            <Image onError={() => setFailed(product.image)} source={imageSource} style={styles.image} resizeMode="contain" />
          ) : (
            <Ionicons name="image-outline" size={28} color={COLORS.textMuted} />
          )}
          {badge && <Text style={[styles.badge, !isUnavailable && styles.sale]}>{badge}</Text>}
        </View>
        <View style={styles.details}>
          <Text style={styles.name} numberOfLines={2}>
            {product.name}
          </Text>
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
        onPress={() => onToggleWishlist?.(product)}
        accessibilityLabel={
          isWishlisted ? 'Remove ' + product.name + ' from wishlist' : 'Save ' + product.name + ' to wishlist'
        }
      >
        <View style={styles.heart}>
          <WishlistIcon selected={isWishlisted} size={19} />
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
  card: { ...UI.surface, overflow: 'hidden' },
  photo: {
    aspectRatio: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.white,
  },
  image: { width: '94%', height: '94%' },
  badge: {
    position: 'absolute',
    bottom: 4,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 7,
    overflow: 'hidden',
    fontFamily: FONT.bold,
    fontSize: 11,
    color: COLORS.white,
    backgroundColor: 'rgba(35,48,44,0.88)',
  },
  sale: { color: COLORS.emeraldDark, backgroundColor: COLORS.highlight },
  details: { padding: 10, gap: 5, flexGrow: 1 },
  name: { color: COLORS.textPrimary, fontFamily: FONT.semi, fontSize: 14, lineHeight: 19, flexGrow: 1 },
  price: { fontFamily: FONT.heavy, letterSpacing: -0.4, fontSize: 17, color: COLORS.emeraldPrimary },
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
  heart: { ...UI.surface, width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  add: {
    ...UI.action,
    backgroundColor: COLORS.emeraldSubtle,
    minHeight: 44,
    margin: 7,
    marginTop: 0,
    paddingHorizontal: 5,
    borderRadius: 12,
    gap: 5,
  },
}));
