import React, { useEffect, useMemo, useState } from 'react';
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
import { fetchLiveProducts } from '../../services/catalogService';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import ProductCard from '../../components/ProductCard';

export default function CategoryListingScreen({
  categorySlug,
  categoryName,
  taxonomy,
  initialSubCategorySlug,
  initialSubCategoryName,
  initialQuery,
}) {
  const { width } = useWindowDimensions();
  const { goBack, navigate } = useNavigation();
  const { cart, wishlist, toggleWishlist, addToCart } = useApp();
  const [searchText, setSearchText] = useState(initialQuery || '');
  const [appliedSearch, setAppliedSearch] = useState(initialQuery?.trim() || '');
  const [selectedSubCategory, setSelectedSubCategory] = useState(initialSubCategorySlug || 'all');
  const [sortMode, setSortMode] = useState('default');
  const [showTypeFilters, setShowTypeFilters] = useState(true);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const [products, setProducts] = useState([]);
  const [nextCursor, setNextCursor] = useState(null);
  const [request, setRequest] = useState({ key: null, after: null });
  const [status, setStatus] = useState('loading');

  const subcategories = useMemo(() => {
    const seen = new Set();
    return (taxonomy?.sections || []).flatMap(section => section.subcategories || []).filter(item => {
      if (!item.slug || seen.has(item.slug)) return false;
      seen.add(item.slug);
      return true;
    });
  }, [taxonomy]);
  const selectedSubCategoryName = subcategories.find(item => item.slug === selectedSubCategory)?.name
    || (selectedSubCategory !== 'all' ? initialSubCategoryName : null);
  const pageTitle = selectedSubCategoryName || (categorySlug === 'all' ? 'All products' : categoryName);
  const collectionTitle = categorySlug === 'all' ? 'All products' : `All ${categoryName}`;
  const queryKey = JSON.stringify([categorySlug, selectedSubCategory, appliedSearch]);
  const after = request.key === queryKey ? request.after : null;
  const cardWidth = Math.floor((width - 38) / 2);
  const featuredCardWidth = Math.min(190, Math.floor(width * 0.5));

  useEffect(() => {
    const timer = setTimeout(() => setAppliedSearch(searchText.trim()), 280);
    return () => clearTimeout(timer);
  }, [searchText]);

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
    setStatus('loading');
    if (!after) {
      setProducts([]);
      setNextCursor(null);
    }

    fetchLiveProducts({
      categorySlug: categorySlug === 'all' ? undefined : categorySlug,
      subCategorySlug: selectedSubCategory === 'all' ? undefined : selectedSubCategory,
      q: appliedSearch || undefined,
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
  }, [queryKey, request]);

  const handleSubCategorySelect = slug => {
    Keyboard.dismiss();
    setSelectedSubCategory(slug);
  };

  const loadPage = cursor => {
    setStatus('loading');
    setRequest({ key: queryKey, after: cursor });
  };

  const openProduct = product => navigate('product-detail', { productId: product.id, product });
  const addProductToBag = product => addToCart(product, product.colors?.[0], product.sizes?.[0]);
  const orderedProducts = useMemo(() => {
    if (sortMode === 'default') return products;
    const multiplier = sortMode === 'price-low' ? 1 : -1;
    return [...products].sort((a, b) => multiplier * ((a.priceMinor || 0) - (b.priceMinor || 0)));
  }, [products, sortMode]);
  const featuredProducts = orderedProducts.slice(0, 5);
  const sortModeLabel = sortMode === 'price-low'
    ? 'price: low to high'
    : sortMode === 'price-high' ? 'price: high to low' : 'default order';

  const cycleSort = () => {
    setSortMode(current => current === 'default' ? 'price-low' : current === 'price-low' ? 'price-high' : 'default');
  };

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
          onPress={() => navigate('bag')}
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
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageTitle}>{pageTitle}</Text>
        <Text style={styles.collectionLabel}>
          {appliedSearch ? `Matches in ${pageTitle}` : `Explore ${pageTitle}`}
        </Text>

        {featuredProducts.length > 0 && (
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

        {showTypeFilters && (
          <>
            <View style={styles.filterHeader}>
              <Text style={styles.filterTitle}>Browse by type</Text>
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
                onPress={() => handleSubCategorySelect('all')}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, selectedSubCategory === 'all' && styles.filterChipTextSelected]}>
                  All items
                </Text>
              </TouchableOpacity>
              {subcategories.map(item => {
                const isSelected = selectedSubCategory === item.slug;
                return (
                  <TouchableOpacity
                    key={item.slug}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: isSelected }}
                    style={[styles.filterChip, isSelected && styles.filterChipSelected]}
                    onPress={() => handleSubCategorySelect(item.slug)}
                    activeOpacity={0.8}
                  >
                    <Text style={[styles.filterChipText, isSelected && styles.filterChipTextSelected]} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}

        <View style={styles.productsHeader}>
          <Text style={styles.productsTitle}>{selectedSubCategoryName || collectionTitle}</Text>
          {status === 'ready' && <Text style={styles.productsMeta}>
            {sortMode === 'default' ? `${products.length} shown` : sortModeLabel}
          </Text>}
        </View>

        {status === 'loading' && products.length === 0 && (
          <View style={styles.stateBox}>
            <ActivityIndicator color={COLORS.emeraldPrimary} />
            <Text style={styles.stateText}>Finding products…</Text>
          </View>
        )}

        {status === 'error' && products.length === 0 && (
          <View style={styles.stateBox}>
            <Text style={styles.stateTitle}>Products couldn’t load</Text>
            <Text style={styles.stateText}>Your search is still here. Check your connection and try again.</Text>
            <TouchableOpacity accessibilityRole="button" style={styles.retryButton} onPress={() => loadPage(null)}>
              <Text style={styles.retryButtonText}>Try again</Text>
            </TouchableOpacity>
          </View>
        )}

        {status === 'ready' && products.length === 0 && (
          <View style={styles.stateBox}>
            <Text style={styles.stateTitle}>No matching products</Text>
            <Text style={styles.stateText}>Try a different search or choose another type.</Text>
          </View>
        )}

        <View style={styles.productGrid}>
          {orderedProducts.map(product => (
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
          accessibilityLabel={`Change product sort order, currently ${sortModeLabel}`}
          style={styles.bottomControlButton}
          onPress={cycleSort}
          activeOpacity={0.8}
        >
          <Ionicons name="swap-vertical" size={20} color={COLORS.white} />
          <Text style={styles.bottomControlText}>Sort</Text>
        </TouchableOpacity>
        <View style={styles.controlDivider} />
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={showTypeFilters ? 'Hide product filters' : 'Show product filters'}
          accessibilityState={{ expanded: showTypeFilters }}
          style={styles.bottomControlButton}
          onPress={() => setShowTypeFilters(visible => !visible)}
          activeOpacity={0.8}
        >
          <Ionicons name="options-outline" size={20} color={COLORS.white} />
          <Text style={styles.bottomControlText}>Filters</Text>
        </TouchableOpacity>
      </View>}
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
    paddingBottom: 124,
  },
  pageTitle: {
    fontSize: 25,
    lineHeight: 32,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  collectionLabel: {
    marginTop: 4,
    marginBottom: 17,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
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
    bottom: 14,
    alignSelf: 'center',
    width: 260,
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    borderRadius: 28,
    backgroundColor: COLORS.emeraldDark,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 7,
  },
  bottomControlButton: {
    flex: 1,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  bottomControlText: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.white,
  },
  controlDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(255,255,255,0.24)',
  },
});
