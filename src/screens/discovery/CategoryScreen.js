import { themedSheet, useTheme } from '../../theme/Theme';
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
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, {
  FadeIn,
  FadeOut,
  LinearTransition,
  ReduceMotion,
} from 'react-native-reanimated';
import { categoryCovers } from '../../data/categoryCovers';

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
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { liveCategories, loadCatalogueData, isLoadingCatalogue, categoryLoadFailed } = useApp();
  const { currentRoute, navigate, updateCurrentParams, routeHistory, goBack } = useNavigation();
  const { width: screenWidth } = useWindowDimensions();
  const primaryCategories = useMemo(() => liveCategories.filter(cat => cat.id !== 'all'), [liveCategories]);
  const initialSlug = currentRoute.params?.categorySlug;
  const listingMode = currentRoute.params?.view === 'listing' || initialSlug === 'all';
  const activeCategorySlug = listingMode && initialSlug
    ? initialSlug
    : primaryCategories.find(cat => cat.id === initialSlug)?.id || primaryCategories[0]?.id;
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
    setSearchQuery('');
    setProductSearch('');
    updateCurrentParams({ categorySlug: slug, query: '' });
    if (rightScrollRef.current) {
      rightScrollRef.current.scrollTo({ y: 0, animated: true });
    }
  };

  const openCategoryListing = ({ subCategory, section } = {}) => {
    navigate('category', {
      categorySlug: activeCategorySlug,
      view: 'listing',
      query: productSearch || query || undefined,
      ...(section ? {
        sectionTitle: section.title,
        sectionSlugs: section.subcategories.map(item => item.slug).join(','),
      } : {}),
      ...(subCategory ? {
        subCategorySlug: subCategory.slug,
        subCategoryName: subCategory.name,
      } : {}),
    });
  };

  const sectionsToDisplay = taxonomyData?.sections || [];

  // Active category display name
  const spotlight = sectionsToDisplay.flatMap(section => section.subcategories)
    .find(item => item.coverImageUrl || categoryCovers[item.slug]);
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
          key={JSON.stringify([activeCategorySlug, currentRoute.params?.subCategorySlug, currentRoute.params?.sectionSlugs])}
          categorySlug={activeCategorySlug}
          categoryName={activeCategoryTitle}
          taxonomy={taxonomyData}
          initialSubCategorySlug={currentRoute.params?.subCategorySlug || null}
          initialSubCategoryName={currentRoute.params?.subCategoryName || null}
          initialQuery={currentRoute.params?.query || ''}
        />
      ) : (
        <>
        <View style={styles.titleRow}>
          {routeHistory.length>1 && <TouchableOpacity accessibilityRole="button" accessibilityLabel="Go back" style={UI.iconButton} onPress={goBack}>
            <Ionicons name="arrow-back" size={21} color={COLORS.emeraldPrimary}/>
          </TouchableOpacity>}
          <Text accessibilityRole="header" style={[UI.heading,{flex:1}]}>Categories</Text>
          <TouchableOpacity style={styles.sectionSeeAll} accessibilityRole="link" onPress={()=>navigate('category',{categorySlug:'all',view:'listing'})}>
            <Text style={UI.label}>All products</Text><Ionicons name="arrow-forward" size={16} color={COLORS.emeraldPrimary}/>
          </TouchableOpacity>
        </View>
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
              name={sidebarCollapsed ? 'expand-outline' : 'contract-outline'}
              size={19}
              color={COLORS.emeraldPrimary}
            />
          </TouchableOpacity>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={19} color={COLORS.textMuted} style={styles.searchIcon} />
            <TextInput accessibilityLabel="Search all products"
              style={styles.searchInput}
              placeholder="Search all products"
              placeholderTextColor={COLORS.textMuted}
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
              <TouchableOpacity accessibilityLabel="Clear search" accessibilityRole="button" onPress={() => {setSearchQuery('');updateCurrentParams({query:''});}} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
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
                            color={isActive ? COLORS.white : COLORS.textSecondary}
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
                  bottomInset={24}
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
                    <View style={styles.departmentHeader}>
                      <Text accessibilityRole="header" style={styles.departmentTitle}>{activeCategoryTitle}</Text>
                      <TouchableOpacity
                        accessibilityRole="link"
                        accessibilityLabel={`View all products in ${activeCategoryTitle}`}
                        style={styles.sectionSeeAll}
                        onPress={() => openCategoryListing()}
                      >
                        <Text style={styles.sectionSeeAllText}>Shop all</Text>
                        <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
                      </TouchableOpacity>
                    </View>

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

                    {spotlight && <TouchableOpacity accessibilityRole="link"
                      accessibilityLabel={'Explore ' + spotlight.name}
                      style={styles.feature} onPress={() => openCategoryListing({subCategory: spotlight})}>
                      <View style={{flex:1,gap:5}}>
                        <Text style={styles.featureLabel}>SPOTLIGHT</Text>
                        <Text numberOfLines={3} style={styles.featureTitle}>{spotlight.name}</Text>
                        <Ionicons name="arrow-forward" color={COLORS.goldLight} size={18}/>
                      </View>
                      <View style={styles.featurePhoto}>
                        <CategoryCover uri={spotlight.coverImageUrl} bundledSource={categoryCovers[spotlight.slug]} icon="grid-outline" />
                      </View>
                    </TouchableOpacity>}
                    {sectionsToDisplay.map(section => {
                      const remaining = section.subcategories.filter(item => item !== spotlight);
                      if (!remaining.length) return null;
                      const columns = screenWidth - sidebarWidth >= 430 ? 3 : 2;

                      return (
                        <View key={section.id} style={styles.sectionBlock}>
                          <View style={styles.sectionHeaderRow}>
                            <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
                            {!section.isUngrouped && (
                              <TouchableOpacity
                                accessibilityRole="link"
                                accessibilityLabel={`View all products in ${section.title}`}
                                style={styles.sectionSeeAll}
                                onPress={() => openCategoryListing({ section })}
                              >
                                <Text style={styles.sectionSeeAllText}>View all</Text>
                                <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
                              </TouchableOpacity>
                            )}
                          </View>

                          <View style={styles.subcatGrid}>
                            {remaining.map(sub => {
                              const icon = Object.hasOwn(CATEGORY_ICONS, sub.icon) ? sub.icon : 'grid-outline';
                              return (
                                <TouchableOpacity
                                  key={sub.id}
                                  style={[styles.subcatCard, { width: columns === 2 ? '48.5%' : '31.3%' }]}
                                  activeOpacity={0.72}
                                  onPress={() => openCategoryListing({ subCategory: sub })}
                                  accessibilityRole="link"
                                  accessibilityLabel={`Browse ${sub.name}`}
                                >
                                  <View style={styles.subcatImageContainer}>
                                    <CategoryCover
                                      uri={sub.coverImageUrl}
                                      bundledSource={categoryCovers[sub.slug]}
                                      icon={icon}
                                    />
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

function CategoryCover({ uri, bundledSource, icon }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const [failedUri, setFailedUri] = useState(null);
  const showRemote = Boolean(uri && failedUri !== uri);
  return (
    <>
      {bundledSource
        ? <Image accessible={false} source={bundledSource} style={styles.subcatImage} resizeMode="contain" />
        : <Ionicons name={icon} size={28} color={COLORS.emeraldPrimary} />}
      {showRemote && (
        <Image accessible={false} source={{ uri }} style={styles.remoteCover} resizeMode="contain"
          onError={() => setFailedUri(uri)} />
      )}
    </>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  safeContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  titleRow: {flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:16,paddingTop:6,backgroundColor:COLORS.surface},
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingTop: 4,
    paddingBottom: 12,
    backgroundColor: COLORS.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: COLORS.border,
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
    backgroundColor: COLORS.cardBg,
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
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
  splitLayout: {
    flex: 1,
    flexDirection: 'row',
  },
  sidebar: {
    backgroundColor: COLORS.cardBg,
    borderRightWidth: 1,
    borderRightColor: COLORS.borderLight,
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
    borderBottomColor: COLORS.borderLight,
    minHeight: 61,
  },
  sidebarItemCollapsed: {
    paddingHorizontal: 0,
    paddingVertical: 12,
    minHeight: 56,
  },
  sidebarItemActive: {
    backgroundColor: COLORS.brand,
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
    backgroundColor: COLORS.highlight,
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
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 16,
  },
  sidebarItemTextActive: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.white,
  },
  contentPane: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  contentScroll: {
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 24,
  },
  departmentHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 10,
  },
  departmentTitle: {
    flex: 1,
    fontFamily: 'PlayfairDisplay-SemiBold',
    fontSize: 24,
    lineHeight: 30,
    color: COLORS.emeraldPrimary,
  },
  sectionBlock: {
    marginBottom: 22,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 44,
    marginBottom: 6,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  sectionSeeAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 44,
  },
  sectionSeeAllText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  subcatGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: '3%',
    rowGap: 14,
  },
  feature: {flexDirection:'row',alignItems:'center',gap:8,padding:13,marginBottom:16,backgroundColor:COLORS.brand,borderRadius:18},
  featureTitle: {...UI.actionText,textAlign:'left'},
  featureLabel: {...UI.label,color:COLORS.goldLight,letterSpacing:1,fontSize:10},
  featurePhoto: {width:'42%',aspectRatio:1,overflow:'hidden',borderRadius:12,backgroundColor:COLORS.white},
  subcatCard: {
    minHeight: 48,
  },
  subcatImageContainer: {
    width: '100%',
    ...UI.surface,
    aspectRatio: 1.04,
    backgroundColor: COLORS.white,
    borderRadius: 14,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  subcatImage: {
    width: '100%',
    height: '100%',
  },
  subcatName: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: COLORS.textPrimary,
    lineHeight: 17,
  },
  remoteCover: {
    ...StyleSheet.absoluteFillObject,
    width: '100%',
    height: '100%',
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
    backgroundColor: COLORS.background,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginTop: 6,
  },
  emptyTitle: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 4,
  },
  exploreAllBtn: {
    backgroundColor: COLORS.brand,
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 20,
  },
  exploreAllBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
}));
