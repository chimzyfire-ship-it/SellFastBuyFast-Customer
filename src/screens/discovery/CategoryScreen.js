import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
  Image,
  Platform,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';
import { COLORS } from '../../theme/colors';
import { fetchCategoryTaxonomy } from '../../services/catalogService';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import CatalogueResults from '../../components/CatalogueResults';
import CategoryListingScreen from './CategoryListingScreen';

const CATEGORY_ICONS = Ionicons.getRawGlyphMap();
const COLLAPSED_SIDEBAR_WIDTH = 56;
const SIDEBAR_TRANSITION = LinearTransition.springify(260)
  .dampingRatio(1)
  .overshootClamping(true)
  .reduceMotion(ReduceMotion.System);
const CATEGORY_LABEL_ENTERING = FadeIn.duration(140).reduceMotion(ReduceMotion.System);
const CATEGORY_LABEL_EXITING = FadeOut.duration(100).reduceMotion(ReduceMotion.System);

export default function CategoryScreen() {
  const { liveCategories, loadCatalogueData, isLoadingCatalogue, categoryLoadFailed } = useApp();
  const { currentRoute, navigate, updateCurrentParams } = useNavigation();
  const { width: screenWidth } = useWindowDimensions();
  const primaryCategories = useMemo(() => liveCategories.filter(cat => cat.id !== 'all'), [liveCategories]);
  const initialSlug = currentRoute.params?.categorySlug;
  const listingMode = currentRoute.params?.view === 'listing' || initialSlug === 'all';
  const [requestedSlug, setActiveCategorySlug] = useState(initialSlug);
  const activeCategorySlug = requestedSlug === 'all'
    ? 'all'
    : primaryCategories.find(cat => cat.id === requestedSlug)?.id || primaryCategories[0]?.id;
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [taxonomy, setTaxonomy] = useState(null);
  const [taxonomyAttempt, setTaxonomyAttempt] = useState(0);
  const taxonomyData = taxonomy?.slug === activeCategorySlug ? taxonomy : null;
  const [searchQuery, setSearchQuery] = useState(currentRoute.params?.query || '');
  const [productSearch, setProductSearch] = useState('');
  const rightScrollRef = useRef(null);
  const expandedSidebarWidth = Math.min(115, Math.floor(screenWidth * 0.29));
  const sidebarWidth = sidebarCollapsed ? COLLAPSED_SIDEBAR_WIDTH : expandedSidebarWidth;
  const searchCardWidth = Math.floor((screenWidth - sidebarWidth - 44) / 2);
  const query = searchQuery.trim();
  const isSearching = query.length > 0;
  const isSearchPending = isSearching && productSearch !== query;

  useEffect(() => {
    setActiveCategorySlug(initialSlug);
  }, [initialSlug]);

  const routeQuery = currentRoute.params?.query || '';
  useEffect(() => {
    setSearchQuery(routeQuery);
  }, [routeQuery]);

  useEffect(() => {
    if (!query) {
      setProductSearch('');
      return undefined;
    }
    const timer = setTimeout(() => setProductSearch(query), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!activeCategorySlug || activeCategorySlug === 'all') {
      setTaxonomy(null);
      return undefined;
    }
    let active = true;
    setTaxonomy(null);
    fetchCategoryTaxonomy(activeCategorySlug).then(
      data => { if (active) setTaxonomy(data); },
      () => { if (active) setTaxonomy({ slug: activeCategorySlug, failed: true }); },
    );
    return () => { active = false; };
  }, [activeCategorySlug, taxonomyAttempt]);

  // Handle changing primary category
  const handleSelectPrimaryCategory = (slug) => {
    setActiveCategorySlug(slug);
    setSearchQuery('');
    setProductSearch('');
    updateCurrentParams({ query: '' });
    if (rightScrollRef.current) {
      rightScrollRef.current.scrollTo({ y: 0, animated: true });
    }
  };

  const openCategoryListing = (subCategory) => {
    navigate('category', {
      categorySlug: activeCategorySlug,
      view: 'listing',
      query: productSearch || query || undefined,
      ...(subCategory ? {
        subCategorySlug: subCategory.slug,
        subCategoryName: subCategory.name,
      } : {}),
    });
  };

  const sectionsToDisplay = taxonomyData?.sections || [];

  // Active category display name
  const activeCategoryObj = primaryCategories.find(
    (c) => c.id === activeCategorySlug || c.slug === activeCategorySlug
  );
  const activeCategoryTitle = activeCategorySlug === 'all'
    ? 'All products'
    : activeCategoryObj?.name || taxonomyData?.name || 'Category';

  return (
    <SafeAreaView style={styles.safeContainer}>
      {listingMode ? (
        <CategoryListingScreen
          key={JSON.stringify([activeCategorySlug, currentRoute.params?.subCategorySlug || null])}
          categorySlug={activeCategorySlug}
          categoryName={activeCategoryTitle}
          taxonomy={taxonomyData}
          initialSubCategorySlug={currentRoute.params?.subCategorySlug || null}
          initialSubCategoryName={currentRoute.params?.subCategoryName || null}
          initialQuery={currentRoute.params?.query || ''}
        />
      ) : (
        <>
        {/* Search and sidebar controls */}
        <View style={styles.headerBar}>
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel={sidebarCollapsed ? 'Expand category sidebar' : 'Collapse category sidebar'}
            accessibilityState={{ expanded: !sidebarCollapsed }}
            style={styles.sidebarToggle}
            activeOpacity={0.72}
            onPress={() => setSidebarCollapsed(collapsed => !collapsed)}
            hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
          >
            <Ionicons
              name={sidebarCollapsed ? 'chevron-forward' : 'chevron-back'}
              size={19}
              color={COLORS.emeraldPrimary}
            />
          </TouchableOpacity>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={19} color="#7E827A" style={styles.searchIcon} />
            <TextInput accessibilityLabel="Search all products"
              style={styles.searchInput}
              placeholder="Search all products"
              placeholderTextColor="#8F928B"
              maxLength={120}
              value={searchQuery}
              onChangeText={value => {
                setSearchQuery(value);
                updateCurrentParams({ query: value });
              }}
              returnKeyType="search"
              onSubmitEditing={() => Keyboard.dismiss()}
              autoCapitalize="none"
            />
            {searchQuery.length > 0 && (
              <TouchableOpacity accessibilityLabel="Clear search" accessibilityRole="button" onPress={() => setSearchQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
                <Ionicons name="close-circle" size={18} color="#9E9F9A" />
              </TouchableOpacity>
            )}
          </View>
        </View>

        {/* Master-Detail Split Screen Layout */}
        <View style={styles.splitLayout}>
          {/* Left Vertical Category Rail */}
          <Animated.View
            layout={SIDEBAR_TRANSITION}
            style={[styles.sidebar, { width: sidebarWidth }]}
          >
            <ScrollView
              showsVerticalScrollIndicator={false}
              accessibilityRole="tablist"
              contentContainerStyle={styles.sidebarContent}
            >
              {primaryCategories.map((cat) => {
                const catSlug = cat.slug || cat.id;
                const isActive = activeCategorySlug === catSlug;
                const iconName = cat.iconName || 'grid-outline';

                return (
                  <TouchableOpacity
                    key={catSlug}
                    style={[
                      styles.sidebarItem,
                      sidebarCollapsed && styles.sidebarItemCollapsed,
                      isActive && styles.sidebarItemActive,
                    ]}
                    activeOpacity={0.7}
                    onPress={() => handleSelectPrimaryCategory(catSlug)}
                    accessibilityRole="tab"
                    accessibilityLabel={`${cat.name} category`}
                    accessibilityState={{ selected: isActive }}
                  >
                    {isActive && <View style={styles.activeIndicatorBar} />}
                    <View style={styles.sidebarItemContent}>
                      {sidebarCollapsed ? (
                        <Animated.View
                          entering={CATEGORY_LABEL_ENTERING}
                          exiting={CATEGORY_LABEL_EXITING}
                          style={styles.sidebarCompactIcon}
                        >
                          <Ionicons
                            name={iconName}
                            size={19}
                            color={isActive ? COLORS.emeraldPrimary : COLORS.textSecondary}
                          />
                        </Animated.View>
                      ) : (
                        <Animated.Text
                          entering={CATEGORY_LABEL_ENTERING}
                          exiting={CATEGORY_LABEL_EXITING}
                          style={[styles.sidebarItemText, isActive && styles.sidebarItemTextActive]}
                          numberOfLines={2}
                        >
                          {cat.name}
                        </Animated.Text>
                      )}
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </Animated.View>

          {/* Right Content Pane */}
          <Animated.View layout={SIDEBAR_TRANSITION} style={styles.contentPane}>
            {isSearching ? (
              isSearchPending ? (
                <View style={styles.searchPending}>
                  <ActivityIndicator accessibilityLabel="Searching all products" color={COLORS.emeraldPrimary} />
                  <Text style={styles.searchPendingText}>Searching all products…</Text>
                </View>
              ) : (
                <CatalogueResults
                  key={JSON.stringify(['global-search', productSearch])}
                  query={productSearch}
                  heading={`Results for “${productSearch}”`}
                  emptyText="No matching products. Try another search."
                  cardWidth={searchCardWidth}
                  debounceMs={0}
                />
              )
            ) : (
              <ScrollView
                ref={rightScrollRef}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="on-drag"
                contentContainerStyle={styles.contentScroll}
              >
                {!activeCategorySlug && (
                  <View style={styles.emptyProductsBox}>
                    <Text style={styles.emptyTitle}>{isLoadingCatalogue ? 'Loading categories…' : categoryLoadFailed ? 'Couldn’t load categories' : 'No categories available'}</Text>
                    {!isLoadingCatalogue && <TouchableOpacity accessibilityRole="button" onPress={loadCatalogueData} style={styles.exploreAllBtn}>
                      <Text style={styles.exploreAllBtnText}>Refresh categories</Text>
                    </TouchableOpacity>}
                  </View>
                )}
                {activeCategorySlug && (
                  <>
                    <TouchableOpacity
                      accessibilityRole="button"
                      accessibilityLabel={`View all products in ${activeCategoryTitle}`}
                      style={styles.seeAllBanner}
                      activeOpacity={0.85}
                      onPress={() => openCategoryListing()}
                    >
                      <Text style={styles.seeAllBannerText}>
                        View all products
                      </Text>
                      <Ionicons name="chevron-forward" size={16} color="#1A1D1A" />
                    </TouchableOpacity>

                    {!taxonomyData && (
                      <View style={styles.searchPending} accessibilityState={{ busy: true }}>
                        <ActivityIndicator color={COLORS.emeraldPrimary} />
                        <Text style={styles.searchPendingText}>Loading subcategories…</Text>
                      </View>
                    )}
                    {taxonomyData?.failed && (
                      <View style={styles.emptyProductsBox}>
                        <Text style={styles.emptyTitle}>Couldn’t load subcategories</Text>
                        <TouchableOpacity accessibilityRole="button" onPress={() => setTaxonomyAttempt(n => n + 1)} style={styles.exploreAllBtn}>
                          <Text style={styles.exploreAllBtnText}>Retry</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {taxonomyData && !taxonomyData.failed && sectionsToDisplay.length === 0 && (
                      <View style={styles.emptyProductsBox}>
                        <Text style={styles.emptyTitle}>No subcategories available</Text>
                      </View>
                    )}

                    {sectionsToDisplay.map((section) => {
                      const columns = screenWidth - sidebarWidth < 300 ? 2 : section.columns || 3;
                      const itemWidthPercent = columns === 2 ? '48%' : '31%';

                      return (
                        <View key={section.id} style={styles.sectionBlock}>
                          <View style={styles.sectionHeaderRow}>
                            <Text style={styles.sectionTitle}>{section.title}</Text>
                            {section.showSeeAll && (
                              <TouchableOpacity accessibilityRole="button" activeOpacity={0.7} onPress={() => openCategoryListing()}>
                                <Text style={styles.sectionSeeAllText}>View all</Text>
                              </TouchableOpacity>
                            )}
                          </View>

                          <View style={styles.subcatGrid}>
                            {section.subcategories.map((sub) => {
                              return (
                                <TouchableOpacity
                                  key={sub.id}
                                  style={[
                                    styles.subcatCard,
                                    { width: itemWidthPercent },
                                  ]}
                                  activeOpacity={0.8}
                                  onPress={() => openCategoryListing(sub)}
                                  accessibilityRole="button"
                                  accessibilityLabel={`Browse ${sub.name}`}
                                >
                                  <View style={styles.subcatImageContainer}>
                                    {sub.image ? <Image source={{ uri: sub.image }} style={styles.subcatImage} resizeMode="cover" />
                                      : <Ionicons name={Object.hasOwn(CATEGORY_ICONS, sub.icon) ? sub.icon : 'grid-outline'} size={22} color={COLORS.emeraldPrimary} />}
                                  </View>
                                  <Text style={styles.subcatName}>{sub.name}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      );
                    })}
                  </>
                )}
              </ScrollView>
            )}
          </Animated.View>
        </View>
        </>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: '#F5F3ED',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: Platform.OS === 'android' ? 10 : 6,
    paddingBottom: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8E1',
  },
  sidebarToggle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.cardBg,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  searchBox: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F2EFE9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Regular',
    color: '#1A1D1A',
    paddingVertical: 0,
  },
  splitLayout: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    backgroundColor: '#F6F4EE',
    borderRightWidth: 1,
    borderRightColor: '#EBE7DF',
  },
  sidebarContent: {
    paddingBottom: 24,
  },
  sidebarItem: {
    position: 'relative',
    paddingVertical: 18,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8E1',
    minHeight: 68,
  },
  sidebarItemCollapsed: {
    paddingHorizontal: 0,
    paddingVertical: 12,
    minHeight: 56,
  },
  sidebarItemActive: {
    backgroundColor: COLORS.white,
  },
  sidebarItemContent: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeIndicatorBar: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 4,
    backgroundColor: COLORS.emeraldPrimary,
  },
  sidebarCompactIcon: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sidebarItemText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#656860',
    textAlign: 'center',
    lineHeight: 16,
  },
  sidebarItemTextActive: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.emeraldPrimary,
  },
  contentPane: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  contentScroll: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 24,
  },
  seeAllBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FAF8F4',
    borderWidth: 1,
    borderColor: '#ECE7DD',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    marginBottom: 14,
  },
  seeAllBannerText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#1A1D1A',
    letterSpacing: 0.3,
  },
  sectionBlock: {
    marginBottom: 18,
    backgroundColor: '#FFFFFF',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#F0ECE4',
    padding: 10,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F3EFE8',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#1A1D1A',
    letterSpacing: 0.4,
  },
  sectionSeeAllText: {
    fontSize: 11.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.emeraldPrimary,
    letterSpacing: 0.2,
  },
  subcatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  subcatCard: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  subcatImageContainer: {
    width: '100%',
    aspectRatio: 1,
    backgroundColor: '#F8F6F0',
    borderRadius: 8,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
    borderWidth: 1,
    borderColor: '#ECE7DE',
  },
  subcatImage: {
    width: '100%',
    height: '100%',
  },
  subcatName: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#2F322D',
    textAlign: 'center',
    lineHeight: 14,
    paddingHorizontal: 2,
  },
  searchPending: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 96,
  },
  searchPendingText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  emptyProductsBox: {
    paddingVertical: 32,
    paddingHorizontal: 16,
    alignItems: 'center',
    backgroundColor: '#FAF8F4',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#ECE8E1',
    marginTop: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#1A1D1A',
    marginBottom: 4,
  },
  exploreAllBtn: {
    backgroundColor: '#0F382C',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  exploreAllBtnText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
});
