import React, { useState, useEffect, useRef } from "react";
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  RefreshControl,
  useWindowDimensions,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { COLORS } from "../../theme/colors";
import { useApp } from "../../context/AppContext";
import { useNavigation } from "../../navigation/NavigationContext";

import SearchBar from "../../components/SearchBar";
import DiscoveryPills from "../../components/DiscoveryPills";
import { fetchStorefrontContent } from "../../services/catalogService";
import HeroCarousel from "../../components/HeroCarousel";
import ProductCard from "../../components/ProductCard";
import {
  ProductCardSkeleton,
  HeroSkeleton,
} from "../../components/SkeletonLoader";


export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const horizontalCardWidth = Math.min(310, Math.floor(width * 0.67));
  const {
    wishlist,
    toggleWishlist,
    liveProducts,
    productLoadFailed,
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
    const frame = requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: restoreScrollY.current, animated: false }));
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
    navigate("product-detail", { productId: product.id, product });
  };

  const openHomeDestination = (route, params) => {
    preserveHomePosition();
    navigate(route, params);
  };

  const productsToDisplay = liveProducts || [];

  return (
    <ScrollView
      ref={scrollRef}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
      onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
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
      {productLoadFailed && <View style={styles.loadError}>
        <Text accessibilityLiveRegion="polite" style={styles.loadErrorText}>Couldn’t refresh products.</Text>
        <TouchableOpacity accessibilityRole="button" style={styles.retry} onPress={onRefresh} disabled={refreshing}>
          <Text style={styles.retryLabel}>{refreshing ? 'Refreshing…' : 'Try again'}</Text>
        </TouchableOpacity>
      </View>}
      {/* 1. Search Bar with Filter Button */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => openHomeDestination("search")}
        style={styles.searchTouchable}
        accessibilityRole="button"
        accessibilityLabel="Search products"
      >
        <View pointerEvents="none">
          <SearchBar
            value=""
            onChangeText={() => {}}
            showFilterButton={false}
          />
        </View>
      </TouchableOpacity>

      {/* 2. Warm Luxury Hero Banner */}
      {isLoadingCatalogue ? (
        <HeroSkeleton />
      ) : (
        <HeroCarousel
          campaigns={campaigns.filter((c) => c.placement === "home_hero")}
          onCtaPress={(campaign) => {
            if (campaign.targetType === "product")
              openHomeDestination("product-detail", { productId: campaign.targetId });
            else if (campaign.targetType === "merchant")
              openHomeDestination("merchant-store", { merchantId: campaign.targetId });
            else openHomeDestination("category", { categorySlug: campaign.targetSlug });
          }}
        />
      )}

      <DiscoveryPills onSelect={mode => {
        if (mode === 'based-on-search') {
          openHomeDestination('search', { query: lastSearchQuery || '', discoveryMode: mode });
        } else {
          openHomeDestination('category', { categorySlug: 'all', view: 'listing', discoveryMode: mode });
        }
      }} />

      <HeroCarousel
        campaigns={campaigns.filter((c) => c.placement === "home_collection")}
        onCtaPress={(campaign) => {
          if (campaign.targetType === "product")
            openHomeDestination("product-detail", { productId: campaign.targetId });
          else if (campaign.targetType === "merchant")
            openHomeDestination("merchant-store", { merchantId: campaign.targetId });
          else openHomeDestination("category", { categorySlug: campaign.targetSlug });
        }}
      />

      {/* 4. Section Header */}
      <View style={styles.sectionHeader}>
        <View style={styles.titleTextWrapper}>
          <Text style={styles.sectionTitle}>
            Top Picks For You
          </Text>
          <Text style={styles.sectionSub}>
            Handpicked quality, just for you
          </Text>
        </View>

        <TouchableOpacity
          style={styles.seeAllContainer}
          activeOpacity={0.75}
          onPress={() => openHomeDestination("category", { categorySlug: "all", view: "listing" })}
          accessibilityRole="button"
          accessibilityLabel="View all products"
        >
          <Text style={styles.seeAllText}>View all</Text>
          <Ionicons
            name="chevron-forward"
            size={14}
            color={COLORS.emeraldPrimary}
          />
        </TouchableOpacity>
      </View>

      {/* 5. Product Showcase Horizontal Scroll & Grid */}
      {isLoadingCatalogue ? (
        <View style={styles.productGrid}>
          {[1, 2, 3, 4].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </View>
      ) : (
        <>
          {/* Horizontal Product Carousel matching mockup */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalProductsContent}
          >
            {productsToDisplay.slice(0, 3).map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                variant="category"
                cardWidth={horizontalCardWidth}
                isWishlisted={wishlist.includes(item.id)}
                onToggleWishlist={toggleWishlist}
                onPress={handleSelectProduct}
              />
            ))}
          </ScrollView>

          {/* 2-Column Grid of Remaining Curated Items */}
          <View style={styles.productGrid}>
            {productsToDisplay.slice(3).map((item) => (
              <ProductCard
                key={item.id}
                product={item}
                variant="category"
                isWishlisted={wishlist.includes(item.id)}
                onToggleWishlist={toggleWishlist}
                onPress={handleSelectProduct}
              />
            ))}
          </View>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  loadError: { marginHorizontal: 20, paddingHorizontal: 12, backgroundColor: '#F7EEE2', borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  loadErrorText: { flex: 1, color: '#634520' },
  retry: { minHeight: 48, justifyContent: 'center' },
  retryLabel: { fontWeight: '700', color: COLORS.emeraldPrimary },
  scrollContent: {
    paddingBottom: 112,
  },
  searchTouchable: {
    width: "100%",
  },
  sectionHeader: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    marginTop: 6,
    marginBottom: 12,
  },
  titleTextWrapper: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 21,
    fontFamily: "PlayfairDisplay-Bold",
    fontWeight: "700",
    color: "#0F382C",
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 12,
    fontFamily: "PlusJakartaSans-Regular",
    color: "#7E827A",
    marginTop: 2,
  },
  seeAllContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
    paddingVertical: 4,
  },
  seeAllText: {
    fontSize: 13,
    fontFamily: "PlusJakartaSans-Bold",
    fontWeight: "700",
    color: "#0F382C",
  },
  horizontalProductsContent: {
    paddingHorizontal: 20,
    gap: 12,
    paddingBottom: 16,
  },
  productGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 20,
    columnGap: 14,
    rowGap: 16,
    marginTop: 4,
  },
});
