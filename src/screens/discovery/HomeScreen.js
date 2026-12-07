import React, { useState, useEffect } from "react";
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
import { fetchStorefrontContent } from "../../services/catalogService";
import HeroCarousel from "../../components/HeroCarousel";
import CategoryNav from "../../components/CategoryNav";
import TrustStrip from "../../components/TrustStrip";
import ProductCard from "../../components/ProductCard";
import {
  ProductCardSkeleton,
  HeroSkeleton,
} from "../../components/SkeletonLoader";


export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const horizontalCardWidth = Math.min(260, Math.floor((width - 60) / 2.3));
  const {
    wishlist,
    toggleWishlist,
    liveProducts,
    productLoadFailed,
    liveCategories,
    isLoadingCatalogue,
    loadCatalogueData,
  } = useApp();
  const { navigate, openModal } = useNavigation();

  const [refreshing, setRefreshing] = useState(false);
  const [campaigns, setCampaigns] = useState([]);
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

  const handleSelectProduct = (product) => {
    navigate("product-detail", { productId: product.id, product });
  };

  const productsToDisplay = liveProducts || [];

  return (
    <ScrollView
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scrollContent}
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
        onPress={() => navigate("search")}
        style={styles.searchTouchable}
        accessibilityRole="button"
        accessibilityLabel="Search products"
      >
        <View pointerEvents="none">
          <SearchBar
            value=""
            onChangeText={() => {}}
            onFilterPress={() => openModal("search-filters")}
            onScanPress={() => openModal("search-filters")}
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
              navigate("product-detail", { productId: campaign.targetId });
            else if (campaign.targetType === "merchant")
              navigate("merchant-store", { merchantId: campaign.targetId });
            else navigate("category", { categorySlug: campaign.targetSlug });
          }}
        />
      )}

      {/* 3. Category Segmented Card Dock */}
      <CategoryNav
        categories={liveCategories}
        activeCategoryId="all"
        onSelectCategory={(id) => {
          if (id !== "all") navigate("category", { categorySlug: id === "more" ? "all" : id });
        }}
      />

      <HeroCarousel
        campaigns={campaigns.filter((c) => c.placement === "home_collection")}
        onCtaPress={(campaign) => {
          if (campaign.targetType === "product")
            navigate("product-detail", { productId: campaign.targetId });
          else if (campaign.targetType === "merchant")
            navigate("merchant-store", { merchantId: campaign.targetId });
          else navigate("category", { categorySlug: campaign.targetSlug });
        }}
      />

      {/* 4. Value Proposition Trust Strip */}
      <TrustStrip />

      {/* 5. Section Header */}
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
          onPress={() => navigate("category", { categorySlug: "all", view: "listing" })}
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

      {/* 6. Product Showcase Horizontal Scroll & Grid */}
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
            {productsToDisplay.map((item) => (
              <ProductCard
                key={item.id}
                product={item}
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
    paddingBottom: 24,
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
