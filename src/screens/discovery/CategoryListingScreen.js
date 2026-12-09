import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { fetchCatalogFilterOptions, fetchCategoryTaxonomy, fetchLiveProducts, fetchStorefrontContent } from '../../services/catalogService';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import ProductCard from '../../components/ProductCard';
import CategorySortSheet from './CategorySortSheet';
import CategoryFiltersSheet from './CategoryFiltersSheet';

const EMPTY_FILTERS = { brand: '', color: '', minPriceNaira: '', maxPriceNaira: '', discounted: false, stock: 'all' };

const RECOMMENDATION_PILLS = [
  { id: 'based-on-search', label: 'Based on your search' },
  { id: 'recently-viewed', label: 'Recently viewed' },
  { id: 'top-sellers', label: 'Top sellers' },
  { id: 'holiday-deals', label: 'Holiday sales deals' },
  { id: 'customer-saves', label: 'Customer saves' },
  { id: 'new-arrivals', label: 'New arrivals' },
  { id: 'top-selling', label: 'Top selling items' },
];

export default function CategoryListingScreen({
  categorySlug,
  categoryName,
  taxonomy,
  initialSubCategorySlug,
  initialSubCategoryName,
  initialQuery,
}) {
  const { width } = useWindowDimensions();
  const { goBack, navigate, currentRoute, updateCurrentParams } = useNavigation();
  const initialSnapshot = currentRoute.params?.listingState;
  const restoreSnapshot = useRef(initialSnapshot || null);
  const scrollRef = useRef(null);
  const scrollOffset = useRef(initialSnapshot?.scrollY || 0);
  const {
    cart, wishlist, savedProducts, recentlyViewed, liveCategories,
    lastSearchQuery, recordSearchQuery, toggleWishlist, addToCart, showToast,
  } = useApp();
  const [searchText, setSearchText] = useState(initialSnapshot?.searchText ?? initialQuery ?? '');
  const [appliedSearch, setAppliedSearch] = useState(initialSnapshot?.appliedSearch ?? initialQuery?.trim() ?? '');
  const [selectedCategorySlug, setSelectedCategorySlug] = useState(initialSnapshot?.selectedCategorySlug || categorySlug || 'all');
  const [selectedSubCategory, setSelectedSubCategory] = useState(initialSnapshot?.selectedSubCategory || initialSubCategorySlug || 'all');
  const [sortMode, setSortMode] = useState(initialSnapshot?.sortMode || 'recommended');
  const [discoveryMode, setDiscoveryMode] = useState(initialSnapshot
    ? initialSnapshot.discoveryMode ?? null
    : currentRoute.params?.discoveryMode || null);
  const [filters, setFilters] = useState(initialSnapshot?.filters || EMPTY_FILTERS);
  const [showSortSheet, setShowSortSheet] = useState(false);
  const [showFiltersSheet, setShowFiltersSheet] = useState(false);
  const [filterOptions, setFilterOptions] = useState(initialSnapshot?.filterOptions || { brands: [], colors: [], hasDiscount: false });
  const [filterOptionsLoaded, setFilterOptionsLoaded] = useState(Boolean(initialSnapshot?.filterOptions));
  const [activeCampaigns, setActiveCampaigns] = useState([]);
  const [campaignsLoaded, setCampaignsLoaded] = useState(false);
  const [listingTaxonomy, setListingTaxonomy] = useState(taxonomy || null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [products, setProducts] = useState(initialSnapshot?.products || []);
  const [nextCursor, setNextCursor] = useState(initialSnapshot?.nextCursor || null);
  const [request, setRequest] = useState({ key: null, after: null });
  const [status, setStatus] = useState(initialSnapshot ? 'ready' : 'loading');

  const sectionSlugs = selectedCategorySlug === categorySlug ? currentRoute.params?.sectionSlugs : undefined;
  const sectionTitle = sectionSlugs ? currentRoute.params?.sectionTitle : null;
  const sectionMembers = useMemo(() => sectionSlugs?.split(','), [sectionSlugs]);
  const activeTaxonomy = selectedCategorySlug === categorySlug
    ? taxonomy
    : listingTaxonomy?.slug === selectedCategorySlug ? listingTaxonomy : null;
  const subcategories = useMemo(() => {
    const seen = new Set();
    return (activeTaxonomy?.sections || []).flatMap(section => section.subcategories || []).filter(item => {
      if (!item.slug || seen.has(item.slug) || (sectionMembers && !sectionMembers.includes(item.slug))) return false;
      seen.add(item.slug);
      return true;
    });
  }, [activeTaxonomy, sectionMembers]);
  const selectedSubCategoryName = subcategories.find(item => item.slug === selectedSubCategory)?.name
    || (selectedCategorySlug === categorySlug && selectedSubCategory !== 'all' ? initialSubCategoryName : null);
  const selectedCategoryName = selectedCategorySlug === 'all'
    ? 'All products'
    : liveCategories.find(item => (item.slug || item.id) === selectedCategorySlug)?.name || categoryName;
  const discoveryTitle = ({
    'based-on-search': 'Based on your search',
    'recently-viewed': 'Recently viewed',
    'top-sellers': 'Top sellers',
    'holiday-deals': 'Holiday sales deals',
    'customer-saves': 'Customer saves',
    'new-arrivals': 'New arrivals',
    'top-selling': 'Top selling items',
  })[discoveryMode];
  const pageTitle = selectedSubCategoryName || sectionTitle || discoveryTitle || selectedCategoryName;
  const collectionTitle = sectionTitle || discoveryTitle || (selectedCategorySlug === 'all' ? 'All products' : `All ${selectedCategoryName}`);
  const effectiveSort = discoveryMode === 'new-arrivals' ? 'newest'
    : discoveryMode === 'top-sellers' ? 'top-sellers'
      : discoveryMode === 'top-selling' ? 'best-selling'
        : sortMode;
  const effectiveDiscount = filters.discounted || discoveryMode === 'holiday-deals';
  const minPriceMinor = filters.minPriceNaira ? Math.round(Number(filters.minPriceNaira) * 100) : undefined;
  const maxPriceMinor = filters.maxPriceNaira ? Math.round(Number(filters.maxPriceNaira) * 100) : undefined;
  const localMode = discoveryMode === 'recently-viewed' || discoveryMode === 'customer-saves';
  const queryKey = JSON.stringify([
    selectedCategorySlug, selectedSubCategory, sectionSlugs, appliedSearch, discoveryMode, effectiveSort,
    filters.brand, filters.color, minPriceMinor, maxPriceMinor, effectiveDiscount, filters.stock,
  ]);
  const after = request.key === queryKey ? request.after : null;
  const cardWidth = Math.floor((width - 38) / 2);
  const featuredCardWidth = Math.min(190, Math.floor(width * 0.5));
  const activeFilterCount = Number(Boolean(filters.brand)) + Number(Boolean(filters.color))
    + Number(Boolean(filters.minPriceNaira || filters.maxPriceNaira))
    + Number(Boolean(effectiveDiscount)) + Number(filters.stock !== 'all')
    + Number(selectedCategorySlug !== (categorySlug || 'all')) + Number(selectedSubCategory !== 'all');
  const salesDiscoveryMode = discoveryMode === 'top-sellers' || discoveryMode === 'top-selling';

  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(searchText.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchText]);

  useEffect(() => {
    if (appliedSearch) recordSearchQuery(appliedSearch);
  }, [appliedSearch, recordSearchQuery]);

  useEffect(() => {
    if (!selectedCategorySlug || selectedCategorySlug === 'all' || selectedCategorySlug === categorySlug) return undefined;
    let active = true;
    fetchCategoryTaxonomy(selectedCategorySlug).then(result => {
      if (active) setListingTaxonomy(result);
    }).catch(() => {
      if (active) setListingTaxonomy(null);
    });
    return () => { active = false; };
  }, [selectedCategorySlug, categorySlug]);

  useEffect(() => {
    let active = true;
    setFilterOptionsLoaded(false);
    fetchCatalogFilterOptions({
      categorySlug: selectedCategorySlug,
      subCategorySlug: selectedSubCategory === 'all' ? undefined : selectedSubCategory,
      sectionSlugs,
      q: appliedSearch || undefined,
    }).then(options => {
      if (active) {
        setFilterOptions(options);
        setFilterOptionsLoaded(true);
      }
    }).catch(() => {
      if (active) {
        setFilterOptions({ brands: [], colors: [], hasDiscount: false, hasSales: false });
        setFilterOptionsLoaded(true);
      }
    });
    return () => { active = false; };
  }, [selectedCategorySlug, selectedSubCategory, sectionSlugs, appliedSearch]);

  useEffect(() => {
    let active = true;
    fetchStorefrontContent().then(items => {
      if (active) {
        setActiveCampaigns(Array.isArray(items) ? items : []);
        setCampaignsLoaded(true);
      }
    }).catch(() => {
      if (active) {
        setActiveCampaigns([]);
        setCampaignsLoaded(true);
      }
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const showListener = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideListener = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showListener.remove();
      hideListener.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;
    if (restoreSnapshot.current?.queryKey === queryKey && restoreSnapshot.current.products?.length) {
      const scrollY = restoreSnapshot.current.scrollY || 0;
      restoreSnapshot.current = null;
      setStatus('ready');
      const frame = requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: scrollY, animated: false }));
      return () => {
        active = false;
        cancelAnimationFrame(frame);
      };
    }
    restoreSnapshot.current = null;
    if (localMode) {
      setProducts([]);
      setNextCursor(null);
      setStatus('ready');
      return () => { active = false; };
    }
    if (salesDiscoveryMode && !filterOptionsLoaded) {
      setStatus('loading');
      return () => { active = false; };
    }
    if (salesDiscoveryMode && !filterOptions.hasSales) {
      setProducts([]);
      setNextCursor(null);
      setStatus('ready');
      return () => { active = false; };
    }
    setStatus('loading');
    if (!after) {
      setProducts([]);
      setNextCursor(null);
    }

    fetchLiveProducts({
      categorySlug: selectedCategorySlug === 'all' ? undefined : selectedCategorySlug,
      subCategorySlug: selectedSubCategory === 'all' ? undefined : selectedSubCategory,
      sectionSlugs,
      q: appliedSearch || undefined,
      sortBy: effectiveSort,
      brand: filters.brand || undefined,
      color: filters.color || undefined,
      minPriceMinor,
      maxPriceMinor,
      discounted: effectiveDiscount,
      inStock: filters.stock === 'all' ? undefined : filters.stock === 'in-stock',
      pageSize: 24,
      after,
    }).then(page => {
      if (!active) return;
      setProducts(previous => after ? previous.concat(page.items) : page.items);
      setNextCursor(page.nextCursor);
      setStatus('ready');
    }).catch(() => {
      if (active) setStatus('error');
    });

    return () => { active = false; };
  }, [queryKey, request, filterOptionsLoaded, filterOptions.hasSales, salesDiscoveryMode]);

  const handleSubCategorySelect = slug => {
    Keyboard.dismiss();
    setSelectedSubCategory(slug);
    setDiscoveryMode(null);
  };

  const loadPage = cursor => {
    setStatus('loading');
    setRequest({ key: queryKey, after: cursor });
  };

  const saveListingSnapshot = () => updateCurrentParams({
    listingState: {
      searchText,
      appliedSearch,
      selectedCategorySlug,
      selectedSubCategory,
      sortMode,
      discoveryMode,
      filters,
      products: orderedProducts.slice(0, 64),
      nextCursor,
      filterOptions,
      filterOptionsLoaded,
      queryKey,
      scrollY: scrollOffset.current,
    },
  });
  const openProduct = product => {
    saveListingSnapshot();
    navigate('product-detail', { productId: product.id, product });
  };
  const addProductToBag = product => addToCart(product, product.colors?.[0], product.sizes?.[0]);
  const localItems = useMemo(() => {
    const source = discoveryMode === 'recently-viewed' ? recentlyViewed : savedProducts;
    const query = appliedSearch.toLowerCase();
    return source.filter(product => {
      const matchesCategory = selectedCategorySlug === 'all' || product.category === selectedCategorySlug;
      const matchesSubcategory = selectedSubCategory === 'all' || product.subCategory === selectedSubCategory;
      const matchesSearch = !query || [product.name, product.brand, product.category, product.merchant]
        .some(value => value?.toLowerCase().includes(query));
      const matchesBrand = !filters.brand || product.brand?.toLowerCase() === filters.brand.toLowerCase();
      const matchesColor = !filters.color || product.colors?.some(value => value.toLowerCase() === filters.color.toLowerCase());
      const price = Number(product.priceMinor ?? Number(product.price || 0) * 100);
      const matchesPrice = (minPriceMinor === undefined || price >= minPriceMinor)
        && (maxPriceMinor === undefined || price <= maxPriceMinor);
      const matchesDiscount = !effectiveDiscount || Number(product.comparePriceMinor || 0) > price;
      const matchesStock = filters.stock === 'all' || Boolean(product.inStock) === (filters.stock === 'in-stock');
      return matchesCategory && matchesSubcategory && (!sectionMembers || sectionMembers.includes(product.subCategory)) && matchesSearch && matchesBrand && matchesColor
        && matchesPrice && matchesDiscount && matchesStock;
    });
  }, [discoveryMode, recentlyViewed, savedProducts, appliedSearch, selectedCategorySlug, selectedSubCategory, sectionMembers, filters, minPriceMinor, maxPriceMinor, effectiveDiscount]);
  const isHolidayDealProduct = product => Number(product.comparePriceMinor || 0) > Number(product.priceMinor || 0)
    && activeCampaigns.some(campaign => {
      const label = `${campaign.title || ''} ${campaign.placement || ''}`;
      if (!/holiday|sale|deal/i.test(label)) return false;
      if (campaign.targetType === 'category') return product.category === campaign.targetSlug;
      if (campaign.targetType === 'product') return product.id === campaign.targetId;
      if (campaign.targetType === 'merchant') return product.merchantId === campaign.targetId;
      return false;
    });
  const orderedProducts = localMode ? localItems
    : discoveryMode === 'holiday-deals' ? products.filter(isHolidayDealProduct)
      : products;
  const featuredProducts = orderedProducts.slice(0, 5);
  const sortModeLabel = ({
    recommended: 'Recommended', newest: 'New arrivals', 'best-selling': 'Top selling items',
    'top-sellers': 'Top sellers', 'price-low': 'Price: low to high', 'price-high': 'Price: high to low',
  })[sortMode] || 'Recommended';
  const recommendationPills = RECOMMENDATION_PILLS;
  const categoryFilterOptions = selectedCategorySlug === 'all'
    ? [{ value: 'all', label: 'All categories' }, ...liveCategories.filter(item => (item.slug || item.id) !== 'all').map(item => ({ value: `category:${item.slug || item.id}`, label: item.name }))]
    : [
      { value: categorySlug === 'all' ? 'all-types' : 'all', label: categorySlug === 'all' ? 'All types' : 'All in category' },
      ...subcategories.map(item => ({ value: `subcategory:${item.slug}`, label: item.name })),
    ];
  const filterDraft = {
    categoryChoice: selectedCategorySlug === 'all'
      ? 'all'
      : selectedSubCategory === 'all' ? (categorySlug === 'all' ? 'all-types' : 'all') : `subcategory:${selectedSubCategory}`,
    ...filters,
  };

  const handleApplyFilters = draft => {
    const minimum = draft.minPriceNaira ? Number(draft.minPriceNaira) : null;
    const maximum = draft.maxPriceNaira ? Number(draft.maxPriceNaira) : null;
    if ((minimum !== null && !Number.isFinite(minimum)) || (maximum !== null && !Number.isFinite(maximum))) {
      showToast('Enter a valid naira amount');
      return;
    }
    if (minimum !== null && maximum !== null && minimum > maximum) {
      showToast('Minimum price must be no greater than maximum price');
      return;
    }
    if (draft.categoryChoice.startsWith('category:')) {
      setSelectedCategorySlug(draft.categoryChoice.slice('category:'.length));
      setSelectedSubCategory('all');
    } else if (draft.categoryChoice.startsWith('subcategory:')) {
      setSelectedSubCategory(draft.categoryChoice.slice('subcategory:'.length));
    } else if (draft.categoryChoice === 'all') {
      setSelectedCategorySlug(categorySlug === 'all' ? 'all' : categorySlug);
      setSelectedSubCategory('all');
    } else {
      if (categorySlug === 'all') setSelectedSubCategory('all');
      else setSelectedSubCategory('all');
    }
    setFilters({
      brand: draft.brand || '',
      color: draft.color || '',
      minPriceNaira: draft.minPriceNaira || '',
      maxPriceNaira: draft.maxPriceNaira || '',
      discounted: Boolean(draft.discounted),
      stock: draft.stock || 'all',
    });
    setDiscoveryMode(null);
    setRequest({ key: null, after: null });
    setShowFiltersSheet(false);
  };

  const selectRecommendation = id => {
    if (id === 'based-on-search') {
      if (!appliedSearch) {
        saveListingSnapshot();
        navigate('search', { query: lastSearchQuery || '', discoveryMode: id });
        return;
      }
      setDiscoveryMode(current => current === id ? null : id);
      setSortMode('recommended');
      return;
    }
    const next = discoveryMode === id ? null : id;
    setDiscoveryMode(next);
    if (next === 'new-arrivals') setSortMode('newest');
    else if (next === 'top-sellers') setSortMode('top-sellers');
    else if (next === 'top-selling') setSortMode('best-selling');
    else setSortMode('recommended');
  };
  const waitingForDiscoveryData = (discoveryMode === 'holiday-deals' && !campaignsLoaded)
    || (salesDiscoveryMode && !filterOptionsLoaded);
  const emptyDescription = discoveryMode === 'recently-viewed'
    ? 'Products you open will appear here for quick access.'
    : discoveryMode === 'customer-saves'
      ? 'Save a product to your list and it will appear here.'
      : discoveryMode === 'based-on-search'
        ? 'Search for a product to see matching items here.'
        : discoveryMode === 'top-sellers' || discoveryMode === 'top-selling'
          ? 'Sales based on paid marketplace orders will appear here as products sell.'
          : discoveryMode === 'holiday-deals'
            ? 'There are no matching active holiday deal products yet.'
            : 'Try a different search or adjust your filters.';

  return (
    <View style={styles.container}>
      <View style={styles.topBar}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back to categories"
          onPress={goBack}
          style={styles.headerButton}
          activeOpacity={0.75}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.textPrimary} />
        </TouchableOpacity>

        <View style={styles.searchBox}>
          <Ionicons name="search-outline" size={20} color="#454943" style={styles.searchIcon} />
          <TextInput
            accessibilityLabel={`Search ${pageTitle}`}
            style={styles.searchInput}
            placeholder="Search products"
            placeholderTextColor="#71756E"
            maxLength={120}
            value={searchText}
            onChangeText={setSearchText}
            onSubmitEditing={() => Keyboard.dismiss()}
            returnKeyType="search"
            autoCapitalize="none"
          />
          {searchText.length > 0 && (
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Clear search"
              onPress={() => setSearchText('')}
              style={styles.clearSearchButton}
            >
              <Ionicons name="close-circle" size={19} color="#777B75" />
            </TouchableOpacity>
          )}
        </View>

        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Shopping bag with ${cart.length} item types`}
          onPress={() => {
            saveListingSnapshot();
            navigate('bag');
          }}
          style={styles.headerButton}
          activeOpacity={0.75}
        >
          <Ionicons name="bag-handle-outline" size={22} color={COLORS.textPrimary} />
          {cart.length > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cart.length > 9 ? '9+' : cart.length}</Text>
            </View>
          )}
        </TouchableOpacity>
      </View>

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>{pageTitle}</Text>
        <Text style={styles.collectionLabel}>
          {appliedSearch ? `Matches in ${pageTitle}` : `Explore ${pageTitle}`}
        </Text>

        {recommendationPills.length > 0 && <View style={styles.recommendationsSection}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.recommendationRow}>
            {recommendationPills.map(item => {
              const active = discoveryMode === item.id;
              return (
                <TouchableOpacity
                  key={item.id}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: active }}
                  onPress={() => selectRecommendation(item.id)}
                  style={[styles.recommendationChip, active && styles.recommendationChipActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.recommendationText, active && styles.recommendationTextActive]}>{item.label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>}

        {(subcategories.length > 0 || (selectedCategorySlug === 'all' && liveCategories.length > 1)) && (
          <>
            <View style={styles.filterHeader}>
              <Text style={styles.filterTitle}>{selectedCategorySlug === 'all' ? 'Browse categories' : 'Browse by type'}</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterRow}
              accessibilityRole="tablist"
            >
              <TouchableOpacity
                accessibilityRole="tab"
                accessibilityState={{ selected: selectedSubCategory === 'all' }}
                style={[styles.filterChip, selectedSubCategory === 'all' && styles.filterChipSelected]}
                onPress={() => {
                  if (selectedCategorySlug === 'all') setSelectedCategorySlug('all');
                  handleSubCategorySelect('all');
                }}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, selectedCategorySlug === 'all' && selectedSubCategory === 'all' && styles.filterChipTextSelected]}>
                  {selectedCategorySlug === 'all' ? 'All categories' : 'All types'}
                </Text>
              </TouchableOpacity>
              {(selectedCategorySlug === 'all' ? liveCategories.filter(item => (item.slug || item.id) !== 'all') : subcategories).map(item => {
                const isSelected = selectedSubCategory === item.slug;
                const itemSlug = item.slug || item.id;
                const categoryMode = selectedCategorySlug === 'all';
                const selected = categoryMode ? selectedCategorySlug === itemSlug : isSelected;
                return (
                  <TouchableOpacity
                    key={itemSlug}
                    accessibilityRole="tab"
                    accessibilityState={{ selected }}
                    style={[styles.filterChip, selected && styles.filterChipSelected]}
                    onPress={() => {
                      if (categoryMode) {
                        setSelectedCategorySlug(itemSlug);
                        setSelectedSubCategory('all');
                        setDiscoveryMode(null);
                      } else handleSubCategorySelect(itemSlug);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.filterChipText, selected && styles.filterChipTextSelected]} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}

        {!discoveryMode && featuredProducts.length > 0 && (
          <View style={styles.featuredSection}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>From this collection</Text>
              <Text style={styles.sectionCount}>{featuredProducts.length} items</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.featuredRow}
            >
              {featuredProducts.map(product => (
                <ProductCard
                  key={`featured-${product.id}`}
                  product={product}
                  variant="category"
                  cardWidth={featuredCardWidth}
                  isWishlisted={wishlist.includes(product.id)}
                  onToggleWishlist={toggleWishlist}
                  onPress={openProduct}
                />
              ))}
            </ScrollView>
          </View>
        )}

        <View style={styles.productsHeader}>
          <Text style={styles.productsTitle}>{selectedSubCategoryName || collectionTitle}</Text>
          {status === 'ready' && <Text style={styles.productsMeta}>
            {`${orderedProducts.length} shown · ${discoveryMode === 'new-arrivals' || discoveryMode === 'top-sellers' || discoveryMode === 'top-selling' ? ({ 'new-arrivals': 'New arrivals', 'top-sellers': 'Top sellers', 'top-selling': 'Top selling items' })[discoveryMode] : sortModeLabel}`}
          </Text>}
        </View>

        {(status === 'loading' || waitingForDiscoveryData) && orderedProducts.length === 0 && (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.emeraldPrimary} />
            <Text style={styles.stateText}>Finding products…</Text>
          </View>
        )}

        {status === 'error' && orderedProducts.length === 0 && (
          <View style={styles.stateBox}>
            <Text style={styles.stateTitle}>Products couldn’t load</Text>
            <Text style={styles.stateText}>Your search is still here. Check your connection and try again.</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.retryButton} onPress={() => loadPage(null)}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}

        {status === 'ready' && orderedProducts.length === 0 && !waitingForDiscoveryData && (
          <View style={styles.stateBox}>
            <Text style={styles.stateTitle}>No products yet</Text>
            <Text style={styles.stateText}>{emptyDescription}</Text>
          </View>
        )}

        <View style={styles.productGrid}>
          {(discoveryMode ? orderedProducts : orderedProducts.slice(featuredProducts.length)).map(product => (
            <ProductCard
              key={product.id}
              product={product}
              variant="category"
              cardWidth={cardWidth}
              isWishlisted={wishlist.includes(product.id)}
              onToggleWishlist={toggleWishlist}
              onPress={openProduct}
              onAddToBag={addProductToBag}
            />
          ))}
        </View>

        {status === 'loading' && products.length > 0 && (
          <ActivityIndicator accessibilityLabel="Loading more products" color={COLORS.emeraldPrimary} style={styles.footerLoader} />
        )}
        {status === 'error' && products.length > 0 && (
          <TouchableOpacity accessibilityRole="button" style={styles.loadMoreButton} onPress={() => loadPage(request.after)}>
            <Text style={styles.loadMoreText}>Couldn’t load more. Try again</Text>
          </TouchableOpacity>
        )}
        {status === 'ready' && nextCursor && (
          <TouchableOpacity accessibilityRole="button" style={styles.loadMoreButton} onPress={() => loadPage(nextCursor)}>
            <Text style={styles.loadMoreText}>Load more products</Text>
          </TouchableOpacity>
        )}
      </ScrollView>

      {!keyboardVisible && <View style={styles.bottomControls}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Sort products, currently ${sortModeLabel}`}
          style={styles.bottomControlButton}
          onPress={() => setShowSortSheet(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="swap-vertical" size={17} color={COLORS.white} />
          <Text style={styles.bottomControlText}>Sort</Text>
        </TouchableOpacity>
        <View style={styles.controlDivider} />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Filters${activeFilterCount ? `, ${activeFilterCount} active` : ''}`}
          accessibilityState={{ expanded: showFiltersSheet }}
          style={styles.bottomControlButton}
          onPress={() => setShowFiltersSheet(true)}
          activeOpacity={0.8}
        >
          <Ionicons name="options-outline" size={17} color={COLORS.white} />
          <Text style={styles.bottomControlText}>Filters</Text>
          {activeFilterCount > 0 && <View style={styles.activeFilterBadge}><Text style={styles.activeFilterBadgeText}>{activeFilterCount}</Text></View>}
        </TouchableOpacity>
      </View>}

      <CategorySortSheet
        visible={showSortSheet}
        selected={effectiveSort}
        hasSales={filterOptions.hasSales}
        onClose={() => setShowSortSheet(false)}
        onSelect={value => {
          setSortMode(value);
          setDiscoveryMode(null);
          setShowSortSheet(false);
        }}
      />
      <CategoryFiltersSheet
        visible={showFiltersSheet}
        value={filterDraft}
        options={filterOptions}
        categoryTitle={selectedCategorySlug === 'all' ? 'Category' : 'Category and type'}
        categoryOptions={categoryFilterOptions}
        onClose={() => setShowFiltersSheet(false)}
        onApply={handleApplyFilters}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE9E2',
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  searchBox: {
    flex: 1,
    minWidth: 0,
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    borderRadius: 13,
    backgroundColor: '#F1F1F1',
  },
  searchIcon: {
    marginRight: 9,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 0,
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textPrimary,
  },
  clearSearchButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: -8,
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: -1,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: COLORS.goldAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadgeText: {
    color: COLORS.white,
    fontSize: 9,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  scroll: {
    flex: 1,
    backgroundColor: '#F5F5F5',
  },
  scrollContent: {
    paddingHorizontal: 14,
    paddingTop: 18,
    paddingBottom: 168,
  },
  pageTitle: {
    fontSize: 25,
    lineHeight: 32,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  collectionLabel: {
    marginTop: 4,
    marginBottom: 12,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  recommendationsSection: {
    marginHorizontal: -14,
    marginBottom: 13,
  },
  recommendationRow: {
    paddingHorizontal: 14,
    gap: 8,
  },
  recommendationChip: {
    minHeight: 38,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 13,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#DCDDD8',
    backgroundColor: COLORS.white,
  },
  recommendationChipActive: {
    backgroundColor: COLORS.emeraldPrimary,
    borderColor: COLORS.emeraldPrimary,
  },
  recommendationText: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: COLORS.textPrimary,
  },
  recommendationTextActive: {
    color: COLORS.white,
  },
  featuredSection: {
    paddingTop: 14,
    paddingBottom: 16,
    marginHorizontal: -14,
    marginBottom: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#EEEEEC',
  },
  sectionHeader: {
    minHeight: 38,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionTitle: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  sectionCount: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  featuredRow: {
    paddingHorizontal: 14,
    paddingTop: 10,
    gap: 12,
  },
  filterHeader: {
    minHeight: 38,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  filterTitle: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.65,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 15,
  },
  filterChip: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 15,
    borderRadius: 9,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E6E5E1',
  },
  filterChipSelected: {
    backgroundColor: COLORS.emeraldPrimary,
    borderColor: COLORS.emeraldPrimary,
  },
  filterChipText: {
    maxWidth: 170,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: COLORS.textPrimary,
  },
  filterChipTextSelected: {
    color: COLORS.white,
  },
  productsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 3,
    paddingBottom: 12,
  },
  productsTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  productsMeta: {
    marginLeft: 10,
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  productGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },
  stateBox: {
    minHeight: 150,
    paddingHorizontal: 24,
    paddingVertical: 28,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E8E5',
    borderRadius: 12,
    gap: 10,
  },
  stateTitle: {
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
    textAlign: 'center',
  },
  stateText: {
    maxWidth: 280,
    fontSize: 12,
    lineHeight: 18,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  retryButton: {
    minHeight: 44,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: COLORS.emeraldPrimary,
  },
  retryButtonText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.white,
  },
  footerLoader: {
    marginTop: 20,
  },
  loadMoreButton: {
    minHeight: 48,
    marginTop: 18,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4E2DC',
  },
  loadMoreText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  bottomControls: {
    position: 'absolute',
    bottom: 80,
    alignSelf: 'center',
    width: 214,
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    borderRadius: 23,
    backgroundColor: COLORS.emeraldDark,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 7,
  },
  bottomControlButton: {
    flex: 1,
    minHeight: 42,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  bottomControlText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.white,
  },
  activeFilterBadge: {
    width: 17,
    height: 17,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 9,
    backgroundColor: COLORS.goldAccent,
  },
  activeFilterBadgeText: {
    fontSize: 9,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.white,
  },
  controlDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
});
