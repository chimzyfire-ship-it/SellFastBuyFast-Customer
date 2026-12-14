import React, { useEffect, useRef, useState } from 'react';
import {
  Image,
  Share,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { fetchLiveProducts, fetchProduct } from '../../services/catalogService';
import { demoDelivery, getDeliveryQuote } from '../../services/checkoutService';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

const COLORS = {
  green: '#0A3D2C',
  green2: '#0E4D38',
  greenSoft: '#E7EFE9',
  sand1: '#F6EFE1',
  sand2: '#ECDFC9',
  card: '#FFFDF8',
  ink: '#1D2B24',
  muted: '#6D7A70',
  line: '#E3D9C6',
  gold: '#B98A3E',
  goldSoft: '#F4E8D2',
  red: '#B3402E',
};

const formatNaira = (minor) => `₦${(Number(minor || 0) / 100).toLocaleString('en-NG', {
  maximumFractionDigits: 2,
})}`;

const humanize = (value) => String(value || '')
  .replace(/[_-]+/g, ' ')
  .replace(/\b\w/g, (letter) => letter.toUpperCase());

const imageSource = (url) => (typeof url === 'string' ? { uri: url } : url);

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
    fetchProduct(id).then((product) => {
      if (active) setResult({ product });
    }).catch(() => {
      if (active) setResult(fallback ? { product: fallback } : { error: true });
    });
    return () => { active = false; };
  }, [id, attempt, fallback]);

  if (result.product) return <ProductDetails listing={result.product} />;
  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.loadingScreen}>
      <Text accessibilityLiveRegion="polite" style={styles.loadingTitle}>
        {result.error ? 'Could not load this product.' : result.product === null ? 'This product is unavailable.' : 'Loading product…'}
      </Text>
      {result.error && (
        <TouchableOpacity accessibilityRole="button" style={styles.textButton} onPress={() => { setResult({}); setAttempt((value) => value + 1); }}>
          <Text style={styles.textButtonLabel}>Retry</Text>
        </TouchableOpacity>
      )}
      <TouchableOpacity accessibilityRole="button" style={styles.textButton} onPress={goBack}>
        <Text style={styles.textButtonLabel}>Go back</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

function DeliveryEstimate({ product, quantity, address, unavailable }) {
  const { navigate } = useNavigation();
  const { isAuthenticated } = useApp();
  const [result, setResult] = useState(null);
  const pending = useRef(false);
  const quote = result?.address === address ? result?.quote : null;
  useEffect(() => {
    if (!quote?.expiresAt) return;
    const timer = setTimeout(() => setResult(null), Math.max(0, Date.parse(quote.expiresAt) - Date.now()));
    return () => clearTimeout(timer);
  }, [quote]);

  async function check() {
    if (!address || !isAuthenticated) return navigate('account-addresses');
    if (pending.current) return;
    pending.current = true;
    setResult({ loading: true });
    try {
      const estimate = await getDeliveryQuote([{ product, quantity }], address);
      if (!Number.isSafeInteger(estimate.feeMinor) || estimate.feeMinor < 0 ||
          !(Date.parse(estimate.expiresAt) > Date.now())) throw new Error('Invalid quote');
      setResult({ quote: estimate, address });
    } catch {
      setResult({ error: true });
    } finally {
      pending.current = false;
    }
  }

  if (unavailable || demoDelivery || !product.defaultVariantId || !product.merchantId) {
    return <Text style={styles.helperText}>{unavailable ? 'Delivery unavailable for this option.' : 'Delivery details are confirmed at checkout.'}</Text>;
  }
  return (
    <View>
      <Text accessibilityLiveRegion="polite" style={styles.helperText}>
        {quote ? `${formatNaira(quote.feeMinor)} for ${quantity} × this item${quote.deliveryEta ? ' · ' + quote.deliveryEta : ''}. Final bag quote at checkout.`
          : result?.error ? 'Could not get a quote. Check your address or try again.'
          : result?.loading ? 'Checking with the courier…' : 'Check the fee for this selection before adding it to your bag.'}
      </Text>
      <TouchableOpacity accessibilityRole="button" style={styles.deliveryAction} disabled={!!result?.loading}
        onPress={quote ? () => navigate('account-addresses') : check}>
        <Text style={styles.textButtonLabel}>{quote ? 'Change address' : !isAuthenticated ? 'Sign in to check delivery' : !address ? 'Choose address' : result?.error ? 'Try again' : 'Check delivery'}</Text>
      </TouchableOpacity>
    </View>
  );
}

function ProductDetails({ listing }) {
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const galleryWidth = Math.min(Math.max(width - 40, 280), 560);
  const galleryHeight = Math.min(Math.max(width * 0.92, 300), 430);
  const galleryRef = useRef(null);
  const { wishlist, toggleWishlist, addToCart, user, addresses, selectedAddressId, recordRecentlyViewed } = useApp();
  const { goBack, navigate, openModal } = useNavigation();
  const variants = Array.isArray(listing.variants) ? listing.variants : [];
  const [variantId, setVariantId] = useState(listing.defaultVariantId || variants[0]?.id || null);
  const [quantity, setQuantity] = useState(1);
  const [activeSlide, setActiveSlide] = useState(0);
  const [expandedDescription, setExpandedDescription] = useState(false);
  const [expandedDelivery, setExpandedDelivery] = useState(false);
  const [expandedReturns, setExpandedReturns] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState([]);

  const selectedVariant = variants.find((item) => item.id === variantId) || variants[0];
  const variantPriceMinor = Number(selectedVariant?.priceMinor ?? listing.priceMinor ?? Math.round(Number(listing.price || 0) * 100));
  const stock = selectedVariant
    ? Number(selectedVariant.availableQuantity || 0)
    : (listing.inStock ? 10 : 0);
  const isUnavailable = Boolean(listing.merchantVacationMode) || stock < 1;
  const maxQuantity = Math.max(1, Math.min(10, stock || 1));
  const effectiveQuantity = Math.min(quantity, maxQuantity);
  const subtotalMinor = variantPriceMinor * effectiveQuantity;
  const selectedColor = selectedVariant?.optionColor || listing.colors?.[0] || null;
  const selectedSize = selectedVariant?.optionSize || selectedVariant?.title || listing.sizes?.[0] || null;
  const product = {
    ...listing,
    defaultVariantId: selectedVariant?.id || listing.defaultVariantId,
    priceMinor: variantPriceMinor,
    price: variantPriceMinor / 100,
    formattedPrice: formatNaira(variantPriceMinor),
  };
  const isWishlisted = wishlist.includes(product.id);
  const photos = (listing.images?.length ? listing.images : [listing.image]).filter(Boolean);
  const address = (addresses || []).find((item) => item.id === selectedAddressId);
  const locationLabel = address ? [address.lga || address.city, address.state].filter(Boolean).join(', ') : 'your delivery address';
  const description = listing.description || 'The seller has not added a product description yet.';
  const highlights = Array.isArray(listing.highlights) ? listing.highlights.filter(Boolean) : [];
  const specifications = { ...(listing.specifications || {}) };
  const ratingAverage = Number(listing.ratingAverage);
  const reviewCount = Number(listing.reviewCount || 0);
  const hasReviews = Number.isFinite(ratingAverage) && ratingAverage > 0 && reviewCount > 0;
  const soldCount = Number(listing.productUnitsSold || 0);

  if (selectedVariant?.sku && !specifications.SKU) specifications.SKU = selectedVariant.sku;
  if (listing.brand && !specifications.Brand) specifications.Brand = listing.brand;
  if (listing.condition && !specifications.Condition) specifications.Condition = humanize(listing.condition);
  if (selectedColor && !specifications.Colour && !specifications.Color) specifications.Colour = selectedColor;
  if (selectedSize && !specifications.Size) specifications.Size = selectedSize;
  if (listing.weightKg && !specifications['Packed weight']) specifications['Packed weight'] = `${listing.weightKg} kg`;
  if (listing.dimensionsCm && !specifications['Packed size']) specifications['Packed size'] = listing.dimensionsCm;

  useEffect(() => {
    recordRecentlyViewed(listing);
  }, [listing.id, recordRecentlyViewed]);

  useEffect(() => {
    setQuantity(1);
  }, [variantId]);

  useEffect(() => {
    galleryRef.current?.scrollTo({ x: activeSlide * galleryWidth, animated: false });
  }, [activeSlide, galleryWidth]);

  useEffect(() => {
    let active = true;
    if (!listing.merchantId && (!listing.category || listing.category === 'general')) return undefined;
    const scope = listing.merchantId ? { merchantId: listing.merchantId } : { categorySlug: listing.category };
    fetchLiveProducts({ ...scope, pageSize: 10, sortBy: 'recommended', inStock: true })
      .then(({ items = [] } = {}) => {
        if (active) setRelatedProducts(items.filter((item) => item.id !== listing.id && item.inStock && !item.merchantVacationMode && (!listing.merchantId || item.merchantId === listing.merchantId)).slice(0, 8));
      })
      .catch(() => { if (active) setRelatedProducts([]); });
    return () => { active = false; };
  }, [listing.id, listing.category, listing.merchantId]);

  const handleOpenStore = () => {
    navigate('merchant-store', {
      merchantId: listing.merchantId,
      merchantName: listing.merchant,
      merchantSlug: listing.merchantSlug,
    });
  };

  const handleAddToBag = () => addToCart(product, selectedColor, selectedSize, false, effectiveQuantity);
  const handleBuyNow = () => {
    if (handleAddToBag()) navigate('bag');
  };

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Take a look at ${listing.name} on SellFastBuyFast: ${formatNaira(variantPriceMinor)}.`,
      });
    } catch (_) {
      // Native share cancellation is a normal user action.
    }
  };

  const openPhoto = (index = activeSlide) => {
    if (!photos.length) return;
    openModal('image-gallery', { images: photos, imageUrl: photos[index], initialIndex: index, title: listing.name });
  };

  const storeLabel = listing.merchantVerified ? 'Verified store' : 'Marketplace seller';
  const salePrice = Number(listing.comparePriceMinor || 0) > variantPriceMinor;
  const ratingText = hasReviews ? `${ratingAverage.toFixed(1)} · ${reviewCount.toLocaleString()} ${reviewCount === 1 ? 'rating' : 'ratings'}` : 'No ratings yet';

  return (
    <LinearGradient colors={[COLORS.sand1, COLORS.sand2, '#DDC7A6']} style={styles.screen}>
      <SafeAreaView edges={['top']} style={styles.safeArea}>
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: 108 + insets.bottom }]}
        >
          <View style={[styles.pageContent, { maxWidth: 720 }]}>
            <View style={[styles.galleryShell, { width: galleryWidth, height: galleryHeight }]}>
              {photos.length ? (
                <ScrollView
                  ref={galleryRef}
                  horizontal
                  pagingEnabled
                  showsHorizontalScrollIndicator={false}
                  onMomentumScrollEnd={(event) => {
                    const next = Math.round(event.nativeEvent.contentOffset.x / galleryWidth);
                    setActiveSlide(Math.max(0, Math.min(next, photos.length - 1)));
                  }}
                >
                  {photos.map((photo, index) => (
                    <TouchableOpacity
                      key={`${String(photo)}-${index}`}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={`Open product photo ${index + 1} of ${photos.length}`}
                      activeOpacity={0.96}
                      onPress={() => openPhoto(index)}
                      style={[styles.gallerySlide, { width: galleryWidth, height: galleryHeight }]}
                    >
                      <Image source={imageSource(photo)} style={styles.heroImage} resizeMode="contain" />
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              ) : (
                <View style={styles.noImage}>
                  <Ionicons name="image-outline" size={42} color={COLORS.muted} />
                  <Text style={styles.noImageText}>Product photos coming soon</Text>
                </View>
              )}

              <View style={styles.galleryControls}>
                <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={styles.iconButton} onPress={goBack}>
                  <Ionicons name="arrow-back" size={21} color={COLORS.green} />
                </TouchableOpacity>
                <View style={styles.galleryControlsRight}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel={isWishlisted ? 'Remove from wishlist' : 'Save to wishlist'}
                    accessibilityState={{ selected: isWishlisted }}
                    style={styles.iconButton}
                    onPress={() => toggleWishlist(product)}
                  >
                    <Ionicons name={isWishlisted ? 'heart' : 'heart-outline'} size={21} color={isWishlisted ? COLORS.red : COLORS.green} />
                  </TouchableOpacity>
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel="Share product" style={styles.iconButton} onPress={handleShare}>
                    <Ionicons name="share-outline" size={20} color={COLORS.green} />
                  </TouchableOpacity>
                </View>
              </View>

              {photos.length > 1 && (
                <>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Previous photo"
                    style={[styles.galleryArrow, styles.galleryArrowLeft]}
                    onPress={() => setActiveSlide((index) => (index - 1 + photos.length) % photos.length)}
                  >
                    <Ionicons name="chevron-back" size={20} color={COLORS.green} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Next photo"
                    style={[styles.galleryArrow, styles.galleryArrowRight]}
                    onPress={() => setActiveSlide((index) => (index + 1) % photos.length)}
                  >
                    <Ionicons name="chevron-forward" size={20} color={COLORS.green} />
                  </TouchableOpacity>
                  <View accessibilityLabel={`Photo ${activeSlide + 1} of ${photos.length}`} style={styles.photoCounter}>
                    <Text style={styles.photoCounterText}>{activeSlide + 1} / {photos.length}</Text>
                  </View>
                </>
              )}
            </View>

            {photos.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.thumbnailRow}>
                {photos.map((photo, index) => (
                  <TouchableOpacity
                    key={`thumb-${String(photo)}-${index}`}
                    accessibilityRole="button"
                    accessibilityLabel={`Show photo ${index + 1}`}
                    accessibilityState={{ selected: activeSlide === index }}
                    onPress={() => setActiveSlide(index)}
                    style={[styles.thumbnail, activeSlide === index && styles.thumbnailActive]}
                  >
                    <Image source={imageSource(photo)} style={styles.thumbnailImage} resizeMode="contain" />
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}

            <TouchableOpacity accessibilityRole="button" style={styles.storeRow} onPress={handleOpenStore}>
              <View style={styles.storeIcon}><Ionicons name="storefront-outline" size={19} color={COLORS.green} /></View>
              <View style={styles.storeCopy}>
                <Text style={styles.storeEyebrow}>{storeLabel}</Text>
                <Text style={styles.storeName} numberOfLines={1}>{listing.merchant || 'SellFast Marketplace Store'}</Text>
              </View>
              {listing.merchantVerified && <Ionicons name="checkmark-circle" size={18} color={COLORS.gold} />}
              <Ionicons name="chevron-forward" size={18} color={COLORS.muted} />
            </TouchableOpacity>

            <View style={styles.titleBlock}>
              {!!listing.category && <Text style={styles.categoryLabel}>{humanize(listing.category)}</Text>}
              <Text style={styles.productTitle}>{listing.name}</Text>
              <View style={styles.ratingRow}>
                <View style={styles.stars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Ionicons
                      key={star}
                      name={hasReviews && star <= Math.round(ratingAverage) ? 'star' : 'star-outline'}
                      size={15}
                      color={hasReviews ? COLORS.gold : '#B6B1A7'}
                    />
                  ))}
                </View>
                <Text style={styles.ratingText}>{ratingText}</Text>
                {soldCount > 0 && <Text style={styles.soldText}>{soldCount.toLocaleString()} sold</Text>}
              </View>
            </View>

            <View style={styles.priceCard}>
              <View style={styles.priceLine}>
                <Text style={styles.price}>{formatNaira(variantPriceMinor)}</Text>
                {salePrice && <Text style={styles.oldPrice}>{formatNaira(listing.comparePriceMinor)}</Text>}
              </View>
              <Text style={styles.priceNote}>Item price · Delivery fee confirmed at checkout</Text>
              {salePrice && <Text style={styles.savingsText}>Save {formatNaira(Number(listing.comparePriceMinor) - variantPriceMinor)}</Text>}
            </View>

            {variants.length > 1 && (
              <View style={styles.card}>
                <SectionTitle title="Options" />
                <Text style={styles.helperText}>Choose an available option</Text>
                <View style={styles.variantList}>
                  {variants.map((option) => {
                    const selected = option.id === selectedVariant?.id;
                    const optionLabel = [option.optionColor, option.optionSize, option.title]
                      .filter((item, index, all) => item && all.indexOf(item) === index)
                      .join(' · ') || 'Default';
                    const optionAvailable = Number(option.availableQuantity || 0) > 0;
                    return (
                      <TouchableOpacity
                        key={option.id}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled: !optionAvailable }}
                        disabled={!optionAvailable}
                        onPress={() => setVariantId(option.id)}
                        style={[styles.variantPill, selected && styles.variantPillSelected, !optionAvailable && styles.variantPillUnavailable]}
                      >
                        <Text style={[styles.variantText, selected && styles.variantTextSelected]}>
                          {optionLabel}{!optionAvailable ? ' · Sold out' : ''}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}

            {variants.length <= 1 && (listing.colors?.length > 0 || listing.sizes?.length > 1) && (
              <View style={styles.card}>
                <SectionTitle title="Options" />
                {!!listing.colors?.length && <Text style={styles.helperText}>Colour · {listing.colors.join(', ')}</Text>}
                {!!listing.sizes?.length && listing.sizes.length > 1 && <Text style={styles.helperText}>Size · {listing.sizes.join(', ')}</Text>}
              </View>
            )}

            <View style={styles.card}>
              <View style={styles.quantityHeader}>
                <View>
                  <SectionTitle title="Quantity" />
                  <Text style={styles.helperText}>{isUnavailable ? 'Currently sold out' : `${stock} available`}</Text>
                </View>
                <View style={styles.stepper}>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Decrease quantity"
                    disabled={effectiveQuantity <= 1 || isUnavailable}
                    onPress={() => setQuantity((value) => Math.max(1, value - 1))}
                    style={styles.stepperButton}
                  ><Ionicons name="remove" size={18} color={COLORS.green} /></TouchableOpacity>
                  <Text accessibilityLiveRegion="polite" style={styles.quantityValue}>{effectiveQuantity}</Text>
                  <TouchableOpacity
                    accessibilityRole="button"
                    accessibilityLabel="Increase quantity"
                    disabled={effectiveQuantity >= maxQuantity || isUnavailable}
                    onPress={() => setQuantity((value) => Math.min(maxQuantity, value + 1))}
                    style={styles.stepperButton}
                  ><Ionicons name="add" size={18} color={COLORS.green} /></TouchableOpacity>
                </View>
              </View>
              <View style={styles.subtotalRow}>
                <Text style={styles.helperText}>Item subtotal</Text>
                <Text style={styles.subtotalValue}>{formatNaira(subtotalMinor)}</Text>
              </View>
            </View>

            <View style={styles.card}>
              <SectionTitle title="Delivery" />
              <View style={styles.deliveryRow}>
                <View style={styles.deliveryIcon}><Ionicons name="location-outline" size={20} color={COLORS.green} /></View>
                <View style={styles.deliveryCopy}>
                  <Text style={styles.deliveryTitle}>Delivery to {locationLabel}</Text>
                  <DeliveryEstimate key={[user?.id, address?.id, product.defaultVariantId, effectiveQuantity, variantPriceMinor].join('/')}
                    product={product} quantity={effectiveQuantity} address={address} unavailable={isUnavailable} />
                </View>
              </View>
            </View>

            <View style={styles.trustRow}>
              <TrustItem icon="checkmark-circle-outline" label="Approved stores" />
              <TrustItem icon="chatbubble-ellipses-outline" label="Buyer support" />
              <TrustItem icon="cube-outline" label="Order updates" />
            </View>

            <View style={styles.card}>
              <SectionTitle title="About This Item" />
              <Text style={styles.bodyText} numberOfLines={expandedDescription ? undefined : 5}>{description}</Text>
              {description.length > 240 && (
                <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: expandedDescription }} onPress={() => setExpandedDescription((value) => !value)} style={styles.readMore}>
                  <Text style={styles.linkText}>{expandedDescription ? 'Show less' : 'Read more'}</Text>
                  <Ionicons name={expandedDescription ? 'chevron-up' : 'chevron-down'} size={15} color={COLORS.green2} />
                </TouchableOpacity>
              )}
              {!!highlights.length && (
                <View style={styles.highlightsBlock}>
                  <Text style={styles.subheading}>Highlights</Text>
                  {highlights.map((item, index) => (
                    <View key={`${item}-${index}`} style={styles.highlightRow}>
                      <Ionicons name="checkmark-circle" size={17} color={COLORS.green2} />
                      <Text style={styles.bodyText}>{item}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>

            {!!Object.keys(specifications).length && (
              <View style={styles.card}>
                <SectionTitle title="Specifications" />
                {Object.entries(specifications).map(([label, value], index) => (
                  <View key={`${label}-${index}`} style={[styles.specRow, index === 0 && styles.specRowFirst]}>
                    <Text style={styles.specLabel}>{label}</Text>
                    <Text style={styles.specValue}>{String(value)}</Text>
                  </View>
                ))}
              </View>
            )}

            <View style={styles.card}>
              <SectionTitle title="Delivery & Returns" />
              <AccordionRow
                title="Delivery information"
                expanded={expandedDelivery}
                onPress={() => setExpandedDelivery((value) => !value)}
              >
                Delivery options, fee, and estimated arrival are provided at checkout using your delivery address and the available logistics service.
              </AccordionRow>
              <AccordionRow
                title="Returns and support"
                expanded={expandedReturns}
                onPress={() => setExpandedReturns((value) => !value)}
              >
                Listing return setting: {humanize(listing.returnPolicy || '7_day_escrow')}. If there is an issue after delivery, open a support request from your order details; requests are reviewed under the marketplace policy.
              </AccordionRow>
              {listing.warranty && <Text style={styles.warrantyText}>Seller warranty: {humanize(listing.warranty)}</Text>}
            </View>

            <View style={styles.card}>
              <SectionTitle title="Verified purchase ratings" />
              {hasReviews ? (
                <View style={styles.reviewSummary}>
                  <Text style={styles.reviewAverage}>{ratingAverage.toFixed(1)}</Text>
                  <View>
                    <View style={styles.stars}>
                      {[1, 2, 3, 4, 5].map((star) => <Ionicons key={star} name={star <= Math.round(ratingAverage) ? 'star' : 'star-outline'} size={16} color={COLORS.gold} />)}
                    </View>
                    <Text style={styles.helperText}>Based on {reviewCount} verified purchase {reviewCount === 1 ? 'rating' : 'ratings'}</Text>
                  </View>
                </View>
              ) : (
                <View style={styles.emptyReviews}>
                  <Ionicons name="star-outline" size={23} color={COLORS.gold} />
                  <View style={styles.deliveryCopy}>
                    <Text style={styles.storeName}>No customer ratings yet</Text>
                    <Text style={styles.helperText}>Only customers who received this item can rate it.</Text>
                  </View>
                </View>
              )}
            </View>

            {!!relatedProducts.length && (
              <View style={styles.relatedSection}>
                <SectionTitle title={listing.merchantId ? `More from ${listing.merchant || 'this store'}` : 'You may also like'} />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.relatedRow}>
                  {relatedProducts.map((item) => (
                    <TouchableOpacity
                      key={item.id}
                      accessibilityRole="button"
                      accessibilityLabel={`View ${item.name}`}
                      onPress={() => navigate('product-detail', { productId: item.id, product: item })}
                      style={styles.relatedCard}
                    >
                      {item.image ? (
                        <Image source={imageSource(item.image)} style={styles.relatedImage} resizeMode="contain" />
                      ) : (
                        <View style={styles.relatedImageFallback}><Ionicons name="image-outline" size={24} color={COLORS.muted} /></View>
                      )}
                      <Text style={styles.relatedName} numberOfLines={2}>{item.name}</Text>
                      <Text style={styles.relatedPrice}>{item.formattedPrice}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}
          </View>
        </ScrollView>

        {listing.merchantVacationMode && (
          <View style={styles.vacationNotice}>
            <Ionicons name="time-outline" size={17} color={COLORS.red} />
            <Text style={styles.vacationText}>This store is temporarily away. Purchasing is paused.</Text>
          </View>
        )}

        <View style={[styles.stickyBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <View style={styles.stickyPriceBlock}>
            <Text style={styles.stickyLabel}>Item subtotal</Text>
            <Text style={styles.stickyPrice}>{formatNaira(subtotalMinor)}</Text>
          </View>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={isUnavailable ? 'Product sold out' : `Add ${effectiveQuantity} to bag`}
            disabled={isUnavailable}
            onPress={handleAddToBag}
            style={[styles.secondaryButton, isUnavailable && styles.disabledButton]}
          >
            <Ionicons name="bag-add-outline" size={17} color={isUnavailable ? COLORS.muted : COLORS.green} />
            <Text style={[styles.secondaryButtonText, isUnavailable && styles.disabledText]}>{isUnavailable ? 'Sold Out' : 'Add to Bag'}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={isUnavailable}
            onPress={handleBuyNow}
            style={[styles.primaryButton, isUnavailable && styles.disabledPrimaryButton]}
          >
            <Text style={[styles.primaryButtonText, isUnavailable && styles.disabledText]}>Buy Now</Text>
            <Ionicons name="arrow-forward" size={15} color={isUnavailable ? COLORS.muted : COLORS.card} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    </LinearGradient>
  );
}

function SectionTitle({ title }) {
  return <Text style={styles.sectionTitle}>{title}</Text>;
}

function TrustItem({ icon, label }) {
  return (
    <View style={styles.trustItem}>
      <Ionicons name={icon} size={19} color={COLORS.green2} />
      <Text style={styles.trustLabel}>{label}</Text>
    </View>
  );
}

function AccordionRow({ title, expanded, onPress, children }) {
  return (
    <View style={styles.accordion}>
      <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded }} onPress={onPress} style={styles.accordionHeader}>
        <Text style={styles.accordionTitle}>{title}</Text>
        <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.green} />
      </TouchableOpacity>
      {expanded && <Text style={styles.accordionBody}>{children}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  safeArea: { flex: 1 },
  loadingScreen: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: COLORS.sand1, padding: 24 },
  loadingTitle: { color: COLORS.ink, fontSize: 17, fontFamily: 'PlusJakartaSans-SemiBold', textAlign: 'center', marginBottom: 12 },
  textButton: { paddingVertical: 10, paddingHorizontal: 18 },
  textButtonLabel: { color: COLORS.green2, fontFamily: 'PlusJakartaSans-Bold', fontSize: 14 },
  scrollContent: { alignItems: 'center' },
  pageContent: { width: '100%', paddingHorizontal: 20, paddingTop: 10, gap: 14 },
  galleryShell: { position: 'relative', alignSelf: 'center', borderRadius: 20, overflow: 'hidden', backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.line, shadowColor: '#543F20', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.1, shadowRadius: 20, elevation: 4 },
  gallerySlide: { alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.card },
  heroImage: { width: '100%', height: '100%' },
  noImage: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8 },
  noImageText: { color: COLORS.muted, fontSize: 13, fontFamily: 'PlusJakartaSans-Medium' },
  galleryControls: { position: 'absolute', top: 12, left: 12, right: 12, flexDirection: 'row', justifyContent: 'space-between' },
  galleryControlsRight: { flexDirection: 'row', gap: 8 },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.card, shadowColor: '#543F20', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.12, shadowRadius: 7, elevation: 3 },
  galleryArrow: { position: 'absolute', top: '48%', width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,253,248,0.92)', alignItems: 'center', justifyContent: 'center' },
  galleryArrowLeft: { left: 10 },
  galleryArrowRight: { right: 10 },
  photoCounter: { position: 'absolute', right: 12, bottom: 12, borderRadius: 15, backgroundColor: 'rgba(29,43,36,0.74)', paddingVertical: 5, paddingHorizontal: 10 },
  photoCounterText: { color: '#FFFDF8', fontSize: 11, fontFamily: 'PlusJakartaSans-Bold' },
  thumbnailRow: { gap: 9, paddingTop: 1, paddingBottom: 3 },
  thumbnail: { width: 62, height: 68, borderRadius: 12, overflow: 'hidden', borderWidth: 1.5, borderColor: 'transparent', backgroundColor: COLORS.card },
  thumbnailActive: { borderColor: COLORS.green },
  thumbnailImage: { width: '100%', height: '100%' },
  storeRow: { minHeight: 68, backgroundColor: COLORS.card, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COLORS.line, shadowColor: '#543F20', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.06, shadowRadius: 12, elevation: 2 },
  storeIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: COLORS.greenSoft, alignItems: 'center', justifyContent: 'center' },
  storeCopy: { flex: 1, minWidth: 0 },
  storeEyebrow: { color: COLORS.muted, fontSize: 10, fontFamily: 'PlusJakartaSans-Bold', textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 2 },
  storeName: { color: COLORS.ink, fontSize: 14, fontFamily: 'PlusJakartaSans-Bold' },
  titleBlock: { paddingTop: 2, gap: 5 },
  categoryLabel: { color: COLORS.green2, fontSize: 11, fontFamily: 'PlusJakartaSans-Bold', textTransform: 'uppercase', letterSpacing: 0.8 },
  productTitle: { color: COLORS.green, fontSize: 28, lineHeight: 35, fontFamily: 'PlayfairDisplay-Bold', fontWeight: '700' },
  ratingRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 7 },
  stars: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  ratingText: { color: COLORS.muted, fontSize: 12, fontFamily: 'PlusJakartaSans-Medium' },
  soldText: { color: COLORS.green2, fontSize: 12, fontFamily: 'PlusJakartaSans-SemiBold', marginLeft: 2 },
  priceCard: { backgroundColor: COLORS.card, borderRadius: 18, borderWidth: 1, borderColor: COLORS.line, padding: 16, gap: 4 },
  priceLine: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  price: { color: COLORS.green, fontSize: 27, fontFamily: 'PlusJakartaSans-ExtraBold', fontWeight: '800' },
  oldPrice: { color: COLORS.muted, fontSize: 14, fontFamily: 'PlusJakartaSans-Medium', textDecorationLine: 'line-through' },
  priceNote: { color: COLORS.muted, fontSize: 11, fontFamily: 'PlusJakartaSans-Medium' },
  savingsText: { color: COLORS.green2, fontSize: 12, fontFamily: 'PlusJakartaSans-Bold', marginTop: 2 },
  card: { backgroundColor: COLORS.card, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: COLORS.line, shadowColor: '#543F20', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 2 },
  sectionTitle: { color: COLORS.green, fontSize: 18, fontFamily: 'PlusJakartaSans-Bold', marginBottom: 9 },
  helperText: { color: COLORS.muted, fontSize: 12, lineHeight: 18, fontFamily: 'PlusJakartaSans-Medium' },
  variantList: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  variantPill: { borderRadius: 14, paddingVertical: 9, paddingHorizontal: 12, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.line },
  variantPillSelected: { borderWidth: 1.5, borderColor: COLORS.green, backgroundColor: COLORS.greenSoft },
  variantPillUnavailable: { opacity: 0.52 },
  variantText: { color: COLORS.muted, fontSize: 12, fontFamily: 'PlusJakartaSans-SemiBold' },
  variantTextSelected: { color: COLORS.green, fontFamily: 'PlusJakartaSans-Bold' },
  quantityHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  stepper: { height: 42, borderRadius: 14, borderWidth: 1, borderColor: COLORS.line, backgroundColor: '#FFFEFB', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 5 },
  stepperButton: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  quantityValue: { minWidth: 20, color: COLORS.ink, textAlign: 'center', fontSize: 15, fontFamily: 'PlusJakartaSans-Bold' },
  subtotalRow: { borderTopWidth: 1, borderTopColor: COLORS.line, marginTop: 15, paddingTop: 13, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  subtotalValue: { color: COLORS.green, fontSize: 15, fontFamily: 'PlusJakartaSans-Bold' },
  deliveryAction: { minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' },
  deliveryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginTop: 2 },
  deliveryIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.greenSoft },
  deliveryCopy: { flex: 1, gap: 3 },
  deliveryTitle: { color: COLORS.ink, fontSize: 13, fontFamily: 'PlusJakartaSans-Bold' },
  trustRow: { flexDirection: 'row', gap: 6, justifyContent: 'space-between', backgroundColor: COLORS.greenSoft, borderRadius: 18, paddingHorizontal: 10, paddingVertical: 13 },
  trustItem: { flex: 1, alignItems: 'center', gap: 5 },
  trustLabel: { color: COLORS.green, textAlign: 'center', fontSize: 9, lineHeight: 13, fontFamily: 'PlusJakartaSans-Bold' },
  bodyText: { color: COLORS.ink, fontSize: 13, lineHeight: 21, fontFamily: 'PlusJakartaSans-Regular' },
  readMore: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  linkText: { color: COLORS.green2, fontSize: 12, fontFamily: 'PlusJakartaSans-Bold' },
  highlightsBlock: { marginTop: 16, gap: 9 },
  subheading: { color: COLORS.green, fontSize: 14, fontFamily: 'PlusJakartaSans-Bold', marginBottom: 1 },
  highlightRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  specRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 18, borderTopWidth: 1, borderTopColor: COLORS.line, paddingVertical: 11 },
  specRowFirst: { borderTopWidth: 0, paddingTop: 2 },
  specLabel: { flex: 0.85, color: COLORS.muted, fontSize: 12, fontFamily: 'PlusJakartaSans-Medium' },
  specValue: { flex: 1.15, color: COLORS.ink, textAlign: 'right', fontSize: 12, lineHeight: 18, fontFamily: 'PlusJakartaSans-SemiBold' },
  accordion: { borderTopWidth: 1, borderTopColor: COLORS.line },
  accordionHeader: { minHeight: 47, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  accordionTitle: { color: COLORS.ink, fontSize: 13, fontFamily: 'PlusJakartaSans-SemiBold' },
  accordionBody: { color: COLORS.muted, fontSize: 12, lineHeight: 19, paddingBottom: 13, fontFamily: 'PlusJakartaSans-Medium' },
  warrantyText: { borderTopWidth: 1, borderTopColor: COLORS.line, paddingTop: 12, color: COLORS.muted, fontSize: 11, fontFamily: 'PlusJakartaSans-Medium' },
  reviewSummary: { flexDirection: 'row', alignItems: 'center', gap: 13, paddingTop: 3 },
  reviewAverage: { color: COLORS.green, fontSize: 30, fontFamily: 'PlayfairDisplay-Bold' },
  emptyReviews: { flexDirection: 'row', alignItems: 'center', gap: 11, paddingVertical: 5 },
  relatedSection: { marginBottom: 2 },
  relatedRow: { gap: 12, paddingBottom: 3 },
  relatedCard: { width: 148, backgroundColor: COLORS.card, borderRadius: 16, borderWidth: 1, borderColor: COLORS.line, padding: 8 },
  relatedImage: { width: '100%', height: 122, borderRadius: 11, backgroundColor: COLORS.sand1 },
  relatedImageFallback: { width: '100%', height: 122, borderRadius: 11, backgroundColor: COLORS.sand1, alignItems: 'center', justifyContent: 'center' },
  relatedName: { marginTop: 8, minHeight: 34, color: COLORS.ink, fontSize: 11, lineHeight: 16, fontFamily: 'PlusJakartaSans-SemiBold' },
  relatedPrice: { color: COLORS.green, fontSize: 12, fontFamily: 'PlusJakartaSans-Bold', marginTop: 4 },
  vacationNotice: { marginHorizontal: 18, marginBottom: 6, backgroundColor: COLORS.goldSoft, borderRadius: 13, paddingHorizontal: 12, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 8 },
  vacationText: { color: COLORS.ink, flex: 1, fontSize: 11, fontFamily: 'PlusJakartaSans-SemiBold' },
  stickyBar: { backgroundColor: COLORS.card, borderTopWidth: 1, borderTopColor: COLORS.line, paddingHorizontal: 14, paddingTop: 11, flexDirection: 'row', alignItems: 'center', gap: 7 },
  stickyPriceBlock: { flex: 1.1, minWidth: 82 },
  stickyLabel: { color: COLORS.muted, fontSize: 9, fontFamily: 'PlusJakartaSans-SemiBold' },
  stickyPrice: { color: COLORS.green, fontSize: 15, fontFamily: 'PlusJakartaSans-ExtraBold', marginTop: 2 },
  secondaryButton: { minHeight: 44, flex: 1, borderRadius: 14, borderWidth: 1, borderColor: COLORS.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 7 },
  secondaryButtonText: { color: COLORS.green, fontSize: 10, fontFamily: 'PlusJakartaSans-Bold' },
  primaryButton: { minHeight: 44, flex: 1, borderRadius: 14, backgroundColor: COLORS.green, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 7 },
  primaryButtonText: { color: COLORS.card, fontSize: 11, fontFamily: 'PlusJakartaSans-Bold' },
  disabledButton: { borderColor: COLORS.line, backgroundColor: '#F4F1EA' },
  disabledPrimaryButton: { backgroundColor: '#D7D4CE' },
  disabledText: { color: COLORS.muted },
});
