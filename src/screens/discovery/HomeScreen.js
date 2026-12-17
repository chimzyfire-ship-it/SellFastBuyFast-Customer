import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  Image,
  View,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONT, UI } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

import DepartmentStrip, { SectionLink } from '../../components/DepartmentStrip';
import ProductShelf from '../../components/ProductShelf';
import DiscoveryPills from '../../components/DiscoveryPills';
import { fetchStorefrontContent } from '../../services/catalogService';
import HeroCarousel from '../../components/HeroCarousel';
import ProductCard from '../../components/ProductCard';
import { ProductCardSkeleton } from '../../components/SkeletonLoader';

export default function HomeScreen() {
  const { width } = useWindowDimensions();

  const {
    wishlist,
    recentlyViewed,
    addToCart,
    toggleWishlist,
    liveProducts,
    productLoadFailed,
    categoryLoadFailed,
    lastSearchQuery,
    isLoadingCatalogue,
    loadCatalogueData,
  } = useApp();
  const { navigate, currentRoute, updateCurrentParams } = useNavigation();

  const [refreshing, setRefreshing] = useState(false);
  const [campaigns, setCampaigns] = useState([]);
  const scrollRef = useRef(null);
  const scrollOffset = useRef(currentRoute.params?.homeScrollY || 0);
  const restoreScrollY = useRef(currentRoute.params?.homeScrollY || 0);
  useEffect(() => {
    if (!restoreScrollY.current) return undefined;
    const frame = requestAnimationFrame(() =>
      scrollRef.current?.scrollTo({ y: restoreScrollY.current, animated: false }),
    );
    restoreScrollY.current = 0;
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    let active = true;
    fetchStorefrontContent()
      .then((items) => {
        if (active) setCampaigns(items);
      })
      .catch(() => {
        if (active) setCampaigns([]);
      });
    return () => {
      active = false;
    };
  }, [isLoadingCatalogue]);

  const onRefresh = async () => {
    setRefreshing(true);
    try {
      await loadCatalogueData();
    } finally {
      setRefreshing(false);
    }
  };

  const preserveHomePosition = () => updateCurrentParams({ homeScrollY: scrollOffset.current });

  const handleSelectProduct = (product) => {
    preserveHomePosition();
    navigate('product-detail', { productId: product.id, product });
  };

  const openHomeDestination = (route, params) => {
    preserveHomePosition();
    navigate(route, params);
  };

  const productsToDisplay = [...liveProducts].sort((a, b) => Number(available(b)) - Number(available(a)));
  const renderProduct = (product) => (
    <ProductCard
      key={product.id}
      product={product}
      onPress={handleSelectProduct}
      onToggleWishlist={toggleWishlist}
      isWishlisted={wishlist.includes(product.id)}
      onAddToBag={(item) => addToCart(item, item.colors?.[0], item.sizes?.[0])}
    />
  );
  const heroes = campaigns.filter((c) => c.placement === 'home_hero');
  const showAll = (discoveryMode) =>
    openHomeDestination('category', { view: 'listing', categorySlug: 'all', discoveryMode });
  const campaignPress = (campaign) => {
    if (campaign.targetType === 'product')
      openHomeDestination('product-detail', { productId: campaign.targetId });
    else if (campaign.targetType === 'merchant')
      openHomeDestination('merchant-store', { merchantId: campaign.targetId });
    else openHomeDestination('category', { categorySlug: campaign.targetSlug });
  };

  return (
    <ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      onScroll={(event) => {
        scrollOffset.current = event.nativeEvent.contentOffset.y;
      }}
      scrollEventThrottle={16}
      onScrollEndDrag={() => preserveHomePosition()}
      onMomentumScrollEnd={() => preserveHomePosition()}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={COLORS.emeraldPrimary}
          colors={[COLORS.emeraldPrimary]}
        />
      }
    >
      {(productLoadFailed || categoryLoadFailed) && (
        <View style={styles.loadError}>
          <Text accessibilityLiveRegion="polite" style={styles.loadErrorText}>
            Couldn’t refresh the store.
          </Text>
          <TouchableOpacity
            accessibilityRole="button"
            style={styles.retry}
            onPress={onRefresh}
            disabled={refreshing}
          >
            <Text style={styles.retryLabel}>{refreshing ? 'Refreshing…' : 'Try again'}</Text>
          </TouchableOpacity>
        </View>
      )}
      <DepartmentStrip onOpen={openHomeDestination} />
      {heroes.length ? (
        <HeroCarousel campaigns={heroes} onCtaPress={campaignPress} />
      ) : (
        <TouchableOpacity
          activeOpacity={0.94}
          accessibilityRole="link"
          accessibilityLabel="Shop new arrivals"
          onPress={() => showAll('new-arrivals')}
        >
          <View style={[styles.banner, { minHeight: Math.min(210, (width - 32) * 0.4) }]}>
            <Image
              source={require('../../../assets/storefront.jpg')}
              resizeMode="cover"
              style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
            />
            <Text style={[styles.headline, { fontSize: width < 360 ? 20 : Math.min(26, width * 0.064) }]}>
              {'Fresh finds,\njust in.'}
            </Text>
            <View style={styles.cta}>
              <Text style={styles.ctaText}>Shop new</Text>
              <Ionicons name="arrow-forward" size={15} color={COLORS.goldLight} />
            </View>
          </View>
        </TouchableOpacity>
      )}
      <ProductShelf
        title="Recently viewed"
        products={recentlyViewed}
        onPress={handleSelectProduct}
        onSeeAll={() => showAll('recently-viewed')}
      />
      <HeroCarousel
        campaigns={campaigns.filter((c) => c.placement === 'home_collection')}
        onCtaPress={campaignPress}
      />
      <SectionLink title="Explore products" action="View all" onPress={() => showAll()} />
      <View style={styles.grid}>
        {isLoadingCatalogue && !liveProducts.length
          ? [1, 2, 3, 4].map((i) => <ProductCardSkeleton key={i} />)
          : productsToDisplay.slice(0, 2).map(renderProduct)}
      </View>
      <DiscoveryPills
        hasSales={liveProducts.some((p) => p.productUnitsSold > 0)}
        hasSearch={Boolean(lastSearchQuery)}
        onSelect={(mode) => {
          if (mode === 'based-on-search')
            openHomeDestination('search', { query: lastSearchQuery, discoveryMode: mode });
          else if (mode === 'budget')
            openHomeDestination('category', { categorySlug: 'all', view: 'listing', maxPriceNaira: '20000' });
          else if (mode === 'price-low')
            openHomeDestination('category', { categorySlug: 'all', view: 'listing', sort: 'price-low' });
          else showAll(mode);
        }}
      />
      <View style={styles.grid}>{productsToDisplay.slice(2).map(renderProduct)}</View>
      {!isLoadingCatalogue && !liveProducts.length && !productLoadFailed && (
        <Text style={[UI.body, { textAlign: 'center' }]}>No products available yet.</Text>
      )}
      <TouchableOpacity
        style={[UI.action, { margin: 16 }]}
        accessibilityRole="link"
        onPress={() => showAll()}
      >
        <Text style={UI.actionText}>Browse all products</Text>
        <Ionicons name="arrow-forward" color={COLORS.white} size={18} />
      </TouchableOpacity>
    </ScrollView>
  );
}

function available(product) {
  return product.inStock && !product.merchantVacationMode;
}

const styles = StyleSheet.create({
  loadError: {
    margin: 12,
    backgroundColor: '#F9EDDB',
    borderRadius: 14,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  loadErrorText: { ...UI.body, flex: 1 },
  retry: { minHeight: 48, justifyContent: 'center' },
  retryLabel: UI.label,
  scrollContent: { paddingBottom: 16 },
  banner: {
    marginHorizontal: 16,
    borderRadius: 18,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
    backgroundColor: COLORS.goldLight,
  },
  headline: { fontFamily: FONT.display, letterSpacing: -0.65, color: COLORS.emeraldDark, maxWidth: '55%' },
  cta: { ...UI.action, minHeight: 34, borderRadius: 18, paddingHorizontal: 14 },
  ctaText: { ...UI.actionText, fontSize: 12 },
  grid: { paddingHorizontal: 16, flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
});
