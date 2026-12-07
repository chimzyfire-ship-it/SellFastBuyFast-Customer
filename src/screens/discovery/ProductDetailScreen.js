import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
  useWindowDimensions,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { fetchProduct } from '../../services/catalogService';
import WishlistIcon from '../../components/WishlistIcon';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

const PRODUCT_ARCH_IMAGES = {
  p1: require('../../../assets/product-smartwatch-arch.jpg'),
  p2: require('../../../assets/product-sneakers-arch.jpg'),
  p3: require('../../../assets/product-perfume-arch.jpg'),
  p4: require('../../../assets/product-handbag-arch.jpg'),
};

export default function ProductDetailScreen() {
  const { currentRoute } = useNavigation();
  const id = currentRoute.params?.productId || currentRoute.params?.product?.id;
  return <ProductLoader key={id} id={id} fallback={currentRoute.params?.product} />;
}

function ProductLoader({ id, fallback }) {
  const { goBack } = useNavigation();
  const [result, setResult] = useState({});
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    fetchProduct(id).then(product => { if (active) setResult({ product }); },
      () => { if (active) setResult(fallback ? { product: fallback } : { error: true }); });
    return () => { active = false; };
  }, [id, attempt, fallback]);
  if (result.product) return <ProductDetails listing={result.product} />;
  return <SafeAreaView style={styles.container}><View style={styles.bentoAboutSection}>
    <Text accessibilityLiveRegion="polite" style={styles.aboutTitle}>
      {result.error ? 'Could not load this product.' : result.product === null ? 'This product is unavailable.' : 'Loading product…'}
    </Text>
    {result.error && <TouchableOpacity accessibilityRole="button" style={styles.sizePill} onPress={() => { setResult({}); setAttempt(n => n + 1); }}>
      <Text>Retry</Text></TouchableOpacity>}
    <TouchableOpacity accessibilityRole="button" style={styles.sizePill} onPress={goBack}><Text>Go back</Text></TouchableOpacity>
  </View></SafeAreaView>;
}

function ProductDetails({ listing }) {
  const { width } = useWindowDimensions();
  const compact = width < 520;
  const imageWidth = Math.min(Math.floor((width - 40) * (compact ? 1 : 0.58)), 420);
  const { wishlist, toggleWishlist, addToCart, recordRecentlyViewed } = useApp();
  const { goBack, navigate, openModal, currentRoute, updateCurrentParams } = useNavigation();
  useEffect(() => { recordRecentlyViewed(listing); }, [listing.id, recordRecentlyViewed]);
  const initialDetailState = currentRoute.params?.productDetailState || {};
  const [variantId, setVariantId] = useState(initialDetailState.variantId || listing.defaultVariantId);
  const variant = listing.variants?.find(item => item.id === variantId);
  const [demoSize, setDemoSize] = useState(listing.sizes?.[0]);
  const [demoColor, setDemoColor] = useState(listing.colors?.[0]);
  const product = variant ? { ...listing, defaultVariantId: variant.id, priceMinor: Number(variant.priceMinor),
    price: Number(variant.priceMinor) / 100, formattedPrice: '₦ ' + (Number(variant.priceMinor) / 100).toLocaleString(),
    sizes: [variant.optionSize || variant.title], colors: variant.optionColor ? [variant.optionColor] : [] } : listing;
  const unavailable = Boolean(product.merchantVacationMode || (listing.variants && !variant?.availableQuantity));
  const isWishlisted = wishlist.includes(product.id);
  const [descriptionExpanded, setDescriptionExpanded] = useState(Boolean(initialDetailState.descriptionExpanded));
  const [activeSlide, setActiveSlide] = useState(initialDetailState.activeSlide || 0);
  const bundledImage = PRODUCT_ARCH_IMAGES[listing.id];
  const imageUrls = listing.images?.length ? listing.images : [listing.image].filter(Boolean);
  const images = bundledImage ? [bundledImage] : imageUrls.map(uri => ({ uri }));
  const handleAddToCart = () => addToCart(product, variant ? variant.optionColor : demoColor,
    variant ? variant.optionSize || variant.title : demoSize);
  const saveProductDetailState = () => updateCurrentParams({
    productDetailState: { variantId, demoSize, demoColor, descriptionExpanded, activeSlide },
  });
  const handleBuyNow = () => {
    if (handleAddToCart()) {
      saveProductDetailState();
      navigate('bag');
    }
  };
  const handleOpenStore = () => {
    saveProductDetailState();
    navigate('merchant-store', { merchantId: product.merchantId, merchantName: product.merchant });
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Check out ${product.name} on SellFastBuyFast - Nigeria's premier luxury marketplace: ${product.formattedPrice}`,
      });
    } catch (e) {
      console.log(e);
    }
  };

  const handleOpenGallery = (source) => openModal('image-gallery', { imageUrl: source, title: product.name });

  return (
    <SafeAreaView style={styles.container}>
      {/* Floating Top Header Bar */}
      <View style={styles.topHeader}>
        <TouchableOpacity accessibilityLabel="Go back" accessibilityRole="button"
          style={styles.circleBtn}
          onPress={goBack}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color="#0F382C" />
        </TouchableOpacity>

        <View style={styles.topHeaderRight}>
          <TouchableOpacity accessibilityLabel={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'} accessibilityRole="button"
            accessibilityState={{ selected: isWishlisted }}
            style={styles.circleBtn}
            onPress={() => toggleWishlist(product)}
            activeOpacity={0.75}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <WishlistIcon selected={isWishlisted} size={20} />
          </TouchableOpacity>

          <TouchableOpacity accessibilityLabel="Share product" accessibilityRole="button"
            style={styles.circleBtn}
            onPress={handleShare}
            activeOpacity={0.75}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
          >
            <Ionicons name="share-outline" size={20} color="#0F382C" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Split Showcase Header */}
        <View style={[styles.heroSection, compact && styles.heroSectionCompact]}>
          {/* Left Column: Metadata, Hierarchy & Price */}
          <View style={[styles.heroLeftCol, compact && styles.heroLeftColCompact]}>
            <Text style={styles.productNameTitle}>{product.name}</Text>
            <Text style={styles.priceHeadingText}>{product.formattedPrice}</Text>
            {product.merchantId ? <TouchableOpacity accessibilityRole="button" style={styles.sizePill}
              onPress={handleOpenStore}>
              <Text>Visit {product.merchant}</Text>
            </TouchableOpacity> : <Text>{product.merchant}</Text>}
          </View>

          {/* Right Column: Cathedral Arched Showcase Frame with Horizontal Sliding Angle Gallery */}
          {images.length > 0 && <View style={[styles.heroRightCol, { width: imageWidth }]}>
            <View style={styles.archedFrame}>
              <ScrollView horizontal pagingEnabled showsHorizontalScrollIndicator={false}
                onMomentumScrollEnd={event => setActiveSlide(Math.round(event.nativeEvent.contentOffset.x / imageWidth))}>
                {images.map((source, index) => <TouchableOpacity accessibilityRole="button" key={index} style={[styles.archSlide, { width: imageWidth }]}
                  accessibilityLabel="View product photo" onPress={() => handleOpenGallery(source)}>
                  <Image source={source} style={styles.archImage} resizeMode="cover" />
                </TouchableOpacity>)}
              </ScrollView>
            </View>
          </View>}
        </View>

        {images.length > 1 && <View style={styles.carouselDashRow}>
          {images.map((_, idx) => {
            const isActive = activeSlide === idx;
            return (
              <View
                key={idx}
                style={[
                  styles.dashDot,
                  isActive && styles.dashPillActive,
                ]}
              />
            );
          })}
        </View>}

        <View style={styles.bentoSelectorsCard}>
          <View style={styles.selectorCol}>
            <Text style={styles.selectorLabel}>Options</Text>
            <View style={styles.sizesRow}>
              {listing.variants ? listing.variants.map(option => (
                <TouchableOpacity key={option.id} disabled={!option.availableQuantity} accessibilityRole="button"
                  accessibilityState={{ selected: option.id === variantId, disabled: !option.availableQuantity }}
                  style={[styles.sizePill, option.id === variantId && styles.sizePillActive]} onPress={() => setVariantId(option.id)}>
                  <Text style={[styles.sizePillText, option.id === variantId && styles.sizePillTextActive]}>
                    {[option.title, option.optionSize, option.optionColor].filter((v,i,all) => v && all.indexOf(v) === i).join(' · ')}
                    {!option.availableQuantity && ' · Sold out'}
                  </Text>
                </TouchableOpacity>
              )) : <>
                {listing.sizes?.map(size => <TouchableOpacity key={size} onPress={() => setDemoSize(size)} style={styles.sizePill}>
                  <Text>{size === demoSize ? '✓ ' : ''}{size}</Text></TouchableOpacity>)}
                {listing.colors?.map(color => <TouchableOpacity key={color} onPress={() => setDemoColor(color)} style={styles.sizePill}>
                  <Text>{color === demoColor ? '✓ ' : ''}{color}</Text></TouchableOpacity>)}
              </>}
            </View>
          </View>
        </View>

        {/* Bento About This Item Section */}
        <View style={styles.bentoAboutSection}>
          <Text style={styles.aboutTitle}>About This Item</Text>
          <Text style={styles.aboutBody} numberOfLines={descriptionExpanded || product.description?.length < 220 ? undefined : 3}>{product.description}</Text>
          {product.description?.length >= 220 && <TouchableOpacity accessibilityRole="button"
            accessibilityLabel={descriptionExpanded ? 'Show less' : 'Read more'}
            aria-expanded={descriptionExpanded}
            accessibilityState={{ expanded: descriptionExpanded }} style={styles.descriptionAction}
            onPress={() => setDescriptionExpanded(expanded => !expanded)}>
            <Text style={styles.descriptionActionLabel}>{descriptionExpanded ? 'Show less' : 'Read more'}</Text>
            <Ionicons name={descriptionExpanded ? 'chevron-up' : 'chevron-down'} size={16} color={COLORS.emeraldPrimary} />
          </TouchableOpacity>}

        </View>
      </ScrollView>

      {/* Vacation Mode Banner if merchant is away */}
      {Boolean(product.merchantVacationMode) && (
        <View style={styles.vacationBanner}>
          <Ionicons name="time-outline" size={16} color="#B45309" />
          <Text style={styles.vacationBannerText}>
            Store temporarily away · Purchasing is paused
          </Text>
        </View>
      )}

      {/* Sticky Bottom Purchase Action Dock */}
      <View style={styles.bottomStickyBar}>
        <View style={styles.priceSummaryCol}>
          <Text style={styles.stickyPriceLabel}>Total Price</Text>
          <Text style={styles.stickyPriceValue}>{product.formattedPrice}</Text>
        </View>

        <View style={styles.verticalBarDivider} />

        <View style={styles.ctaButtonsGroup}>
          <TouchableOpacity
            style={[styles.addBagBtn, unavailable && styles.btnDisabled]}
            activeOpacity={unavailable ? 1 : 0.85}
            onPress={unavailable ? undefined : handleAddToCart}
            disabled={Boolean(unavailable)}
          >
            <Ionicons name="bag-handle-outline" size={17} color={unavailable ? '#9CA3AF' : '#0F382C'} />
            <Text style={[styles.addBagBtnText, unavailable && styles.btnTextDisabled]}>
              {unavailable ? 'Unavailable' : 'Add to Bag'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.buyNowBtn, unavailable && styles.btnDisabledDark]}
            activeOpacity={unavailable ? 1 : 0.88}
            onPress={unavailable ? undefined : handleBuyNow}
            disabled={Boolean(unavailable)}
          >
            <Text style={[styles.buyNowBtnText, unavailable && styles.btnTextDisabled]}>
              {unavailable ? (product.merchantVacationMode ? 'Store away' : 'Sold out') : 'Buy Now'}
            </Text>
            <Ionicons name="arrow-forward" size={14} color={unavailable ? '#9CA3AF' : '#C69B56'} />
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  topHeader: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 6,
    zIndex: 10,
  },
  topHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  scrollContent: {
    paddingBottom: 24,
  },
  heroSection: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 6,
    paddingBottom: 18,
    gap: 12,
    alignItems: 'center',
  },
  heroSectionCompact: { flexDirection: 'column' },
  heroLeftColCompact: { alignSelf: 'stretch' },
  heroLeftCol: {
    flex: 1.0,
    justifyContent: 'center',
    paddingVertical: 4,
  },
  productNameTitle: {
    fontSize: 25,
    fontFamily: 'PlayfairDisplay-Bold',
    fontWeight: '700',
    color: '#0F382C',
    lineHeight: 31,
    letterSpacing: -0.3,
    marginBottom: 6,
  },
  priceHeadingText: {
    fontSize: 23,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#0F382C',
    marginBottom: 12,
  },
  heroRightCol: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  archedFrame: {
    width: '100%',
    height: 310,
    backgroundColor: '#EBE7DF',
    borderTopLeftRadius: 145,
    borderTopRightRadius: 145,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
    overflow: 'hidden',
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
  },
  archSlide: {
    height: 310,
    alignItems: 'center',
    justifyContent: 'center',
  },
  archImage: {
    width: '100%',
    height: '100%',
  },
  carouselDashRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginBottom: 16,
  },
  dashDot: {
    width: 6,
    height: 3.5,
    borderRadius: 2,
    backgroundColor: '#DCD7CC',
  },
  dashPillActive: {
    width: 24,
    backgroundColor: '#0F382C',
  },
  bentoSelectorsCard: {
    marginHorizontal: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderRadius: 22,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#ECE8E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
    marginBottom: 20,
  },
  selectorCol: {
    flex: 1,
    gap: 8,
  },
  selectorLabel: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#1A1D1A',
  },
  sizesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sizePill: {
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE8E1',
  },
  sizePillActive: {
    borderColor: '#0F382C',
    borderWidth: 1.5,
    backgroundColor: '#FAF7F0',
  },
  sizePillText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    fontWeight: '600',
    color: '#7E827A',
  },
  sizePillTextActive: {
    color: '#0F382C',
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
  bentoAboutSection: {
    paddingHorizontal: 20,
  },
  aboutTitle: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
    marginBottom: 8,
  },
  descriptionAction: { minHeight: 48, alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6 },
  descriptionActionLabel: { color: COLORS.emeraldPrimary, fontWeight: '700' },
  aboutBody: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Regular',
    color: '#5C6057',
    lineHeight: 20,
    marginBottom: 16,
  },
  bottomStickyBar: {
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECE8E1',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 10,
  },
  priceSummaryCol: {
    justifyContent: 'center',
  },
  stickyPriceLabel: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#7E827A',
  },
  stickyPriceValue: {
    fontSize: 17,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#0F382C',
    marginTop: 1,
  },
  verticalBarDivider: {
    width: 1,
    height: 32,
    backgroundColor: '#ECE8E1',
    marginHorizontal: 12,
  },
  ctaButtonsGroup: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  addBagBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    borderColor: '#0F382C',
    backgroundColor: '#FFFFFF',
  },
  addBagBtnText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
  },
  buyNowBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#0F382C',
    shadowColor: '#0F382C',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 4,
  },
  buyNowBtnText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#FFFFFF',
  },
  vacationBanner: {
    backgroundColor: '#FFFBEB',
    borderColor: '#FDE68A',
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 8,
    borderRadius: 8,
  },
  vacationBannerText: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#92400E',
  },
  btnDisabled: {
    backgroundColor: '#F3F4F6',
    borderColor: '#E5E7EB',
    opacity: 0.6,
  },
  btnDisabledDark: {
    backgroundColor: '#9CA3AF',
    opacity: 0.6,
  },
  btnTextDisabled: {
    color: '#9CA3AF',
  },
});
