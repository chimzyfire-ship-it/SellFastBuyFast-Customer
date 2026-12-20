import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  Image,
  View,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  useWindowDimensions,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

import DepartmentStrip, { SectionLink } from '../../components/DepartmentStrip';
import StoreShelf from '../../components/StoreShelf';
import { recommend, shoppable } from '../../services/recommendations';
import ProductShelf from '../../components/ProductShelf';
import DiscoveryPills from '../../components/DiscoveryPills';
import { fetchStorefrontContent } from '../../services/catalogService';
import HeroCarousel from '../../components/HeroCarousel';
import ProductCard from '../../components/ProductCard';
import { ProductCardSkeleton } from '../../components/SkeletonLoader';

export default function HomeScreen() {
  const { COLORS, UI, dark } = useTheme();
  const styles = useStyles();
  const { width } = useWindowDimensions();

  const {
    wishlist,
    recentlyViewed,
    addToCart,
    toggleWishlist,
    liveProducts, savedProducts, searches, collections, nextPage, loadNextPage, pageStatus,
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
      scrollRef.current?.scrollToOffset({ offset: restoreScrollY.current, animated: false }),
    );
    restoreScrollY.current = 0;
    return () => cancelAnimationFrame(frame);
  }, []);
  useEffect(() => {
    if (isLoadingCatalogue) return;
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

  const { deals = [], trending = [], budget = [], shops = [] } = collections;
  const recommendations = recommend(liveProducts, savedProducts, recentlyViewed, searches);
  const claimed = new Set();
  const take = (items, limit = 8) => {
    const batch = items.filter(p => !claimed.has(p.id)).slice(0, limit);
    batch.forEach(p => claimed.add(p.id));
    return batch;
  };
  const offers = take(deals.filter(p => p.discountPercent > 0));
  const popular = take(trending);
  const affordable = take(budget.filter(p => p.priceMinor < 2000000));
  const personal = take(recommendations);
  const productsToDisplay = take([...liveProducts].sort((a, b) => Number(shoppable(b)) - Number(shoppable(a))), liveProducts.length);
  const firstRow = !offers.length && !popular.length && !affordable.length ? productsToDisplay.slice(0, 2) : [];
  const remaining = productsToDisplay.slice(firstRow.length);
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
    <FlatList
      ref={scrollRef}
      data={remaining}
      keyExtractor={item => item.id}
      numColumns={2}
      renderItem={({ item }) => renderProduct(item)}
      columnWrapperStyle={styles.grid}
      initialNumToRender={6}
      windowSize={7}
      onEndReachedThreshold={0.6}
      onEndReached={() => { if (nextPage && pageStatus === 'ready') void loadNextPage(); }}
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
      ListHeaderComponent={<>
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
      {heroes.length ? (
        <HeroCarousel campaigns={heroes} onCtaPress={campaignPress} />
      ) : (
        <TouchableOpacity
          activeOpacity={0.94}
          accessibilityRole="link"
          accessibilityLabel="Shop new arrivals"
          onPress={() => showAll('new-arrivals')}
        >
          <View style={[styles.banner, { minHeight: Math.min(220, (width - 32) * 0.45) }]}>
            <Image
              source={require('../../../assets/storefront.jpg')}
              resizeMode="cover"
              style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
            />
            <LinearGradient
              style={StyleSheet.absoluteFill}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              colors={dark
                ? ['#102D26', 'rgba(16,45,38,0.94)', 'rgba(16,45,38,0.13)']
                : ['#FFF0CD', 'rgba(255,240,205,0.88)', 'rgba(255,240,205,0)']}
              locations={[0, 0.32, 0.68]}
            />
            <Text style={[styles.headline, { fontSize: Math.min(31, width * 0.071) }]}>
              {'Fresh finds,\njust in.'}
            </Text>
            <View style={styles.cta}>
              <Text style={styles.ctaText}>Shop new</Text>
              <Ionicons name="arrow-forward" size={15} color={dark ? COLORS.onGold : COLORS.white} />
            </View>
          </View>
        </TouchableOpacity>
      )}
      <DepartmentStrip onOpen={openHomeDestination} />
      <ProductShelf title="Today’s deals" products={offers} onPress={handleSelectProduct}
        onSeeAll={() => openHomeDestination('category', { view: 'listing', categorySlug: 'all', discounted: true, stock: 'in-stock' })} />
      <ProductShelf title="Trending this week" products={popular} onPress={handleSelectProduct} />
      <ProductShelf title="Under ₦20,000" products={affordable} onPress={handleSelectProduct}
        onSeeAll={() => openHomeDestination('category', { view: 'listing', categorySlug: 'all', maxPriceNaira: '19999.99', stock: 'in-stock' })} />
      {!!firstRow.length && <>
        <SectionLink title="Explore products" action="View all" onPress={() => showAll()} />
        <View style={styles.grid}>{firstRow.map(renderProduct)}</View>
      </>}
      {isLoadingCatalogue && !liveProducts.length && <View style={styles.grid}>
        <ProductCardSkeleton/><ProductCardSkeleton/>
      </View>}
      <DiscoveryPills
        hasSales={trending.length > 0}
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
      <ProductShelf title="Continue browsing" products={recentlyViewed} onPress={handleSelectProduct}
        onSeeAll={() => showAll('recently-viewed')} />
      <HeroCarousel campaigns={campaigns.filter(c => c.placement === 'home_collection')} onCtaPress={campaignPress} />
      <StoreShelf shops={shops} open={openHomeDestination}/>
      <ProductShelf title="Picked for you" products={personal} onPress={handleSelectProduct} />
      {!!remaining.length && <SectionLink title="More to explore" action="View all" onPress={() => showAll()} />}
      </>}
      ListFooterComponent={<>
      {pageStatus === 'loading' && <View style={styles.grid}><ProductCardSkeleton/><ProductCardSkeleton/></View>}
      {pageStatus === 'error' && <TouchableOpacity style={[UI.action,{margin:16}]} onPress={loadNextPage}>
        <Text style={UI.actionText}>Retry loading more</Text>
      </TouchableOpacity>}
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
      </>}
    />
  );
}

const useStyles = themedSheet(({ COLORS, UI, dark }) => StyleSheet.create({
  loadError: {
    margin: 12,
    backgroundColor: COLORS.warmSurface,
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
    borderRadius: 22,
    marginBottom: 5,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'flex-start',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
    backgroundColor: COLORS.goldLight,
  },
  headline: { fontFamily: FONT.display, letterSpacing: -0.65, color: dark ? COLORS.white : COLORS.emeraldDark, maxWidth: '52%' },
  cta: { ...UI.action, backgroundColor: dark ? COLORS.goldLight : COLORS.brand, minHeight: 36, borderRadius: 20, paddingHorizontal: 15 },
  ctaText: { ...UI.actionText, color: dark ? COLORS.onGold : COLORS.white, fontSize: 13 },
  grid: { paddingHorizontal: 16, marginBottom: 12, flexDirection: 'row', gap: 12 },
}));
