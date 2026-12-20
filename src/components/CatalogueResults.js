import { useTheme } from '../theme/Theme';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import { fetchLiveProducts } from '../services/catalogService';

import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { productLayout } from './productLayout';
import ProductCard from './ProductCard';

const RowGap = () => <View style={{ height: 12 }} />;

// Callers key the list by the search or store so a late page cannot replace a new query.
export default function CatalogueResults({
  query,
  onSelect,
  merchantId,
  emptyText,
  heading,
  sidebarWidth = 0,
  bottomInset = 24,
  debounceMs = 300,
}) {
  const { COLORS, UI } = useTheme();
  const { wishlist, toggleWishlist } = useApp();
  const { navigate, currentRoute, updateCurrentParams } = useNavigation();
  const { width } = useWindowDimensions();
  const { left, right } = useSafeAreaInsets();
  const available = width - left - right - sidebarWidth;
  const columns = available < 320 ? 1 : 2;
  const { cardWidth } = productLayout(available, columns);
  const initialSnapshot = currentRoute.params?.catalogueState;
  const snapshotMatches = Boolean(initialSnapshot)
    && initialSnapshot.query === query
    && initialSnapshot.merchantId === merchantId;
  const snapshotRef = useRef(snapshotMatches ? initialSnapshot : null);
  const listRef = useRef(null);
  const scrollOffset = useRef(snapshotMatches ? initialSnapshot?.scrollY || 0 : 0);
  const [items, setItems] = useState(snapshotMatches ? initialSnapshot.items || [] : []);
  const [request, setRequest] = useState(snapshotMatches ? initialSnapshot.request || { after: null } : { after: null });
  const [cursor, setCursor] = useState(snapshotMatches ? initialSnapshot.cursor || null : null);
  const [status, setStatus] = useState(snapshotMatches ? 'ready' : 'loading');

  useEffect(() => {
    let active = true;
    if (snapshotRef.current && snapshotRef.current.items?.length) {
      const y = snapshotRef.current.scrollY || 0;
      snapshotRef.current = null;
      const frame = requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: y, animated: false }));
      return () => {
        active = false;
        cancelAnimationFrame(frame);
      };
    }
    const timer = setTimeout(async () => {
      try {
        const page = await fetchLiveProducts({ q: query, merchantId, pageSize: 24, after: request.after });
        if (!active) return;
        setItems(previous => request.after ? previous.concat(page.items) : page.items);
        setCursor(page.nextCursor);
        setStatus('ready');
      } catch {
        if (active) setStatus('error');
      }
    }, query && !request.after ? debounceMs : 0);
    return () => { active = false; clearTimeout(timer); };
  }, [request, query, merchantId, debounceMs]);

  function load(after) {
    setStatus('loading');
    setRequest({ after });
  }
  function openProduct(product) {
    onSelect?.();
    updateCurrentParams({
      catalogueState: {
        query,
        merchantId,
        items,
        cursor,
        request,
        status: 'ready',
        scrollY: scrollOffset.current,
      },
    });
    navigate('product-detail', { productId: product.id, product });
  }
  return <FlatList key={columns} data={items} numColumns={columns} keyExtractor={item => item.id}
    ref={listRef}
    style={{ flex: 1 }}
    onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
    scrollEventThrottle={16}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    contentContainerStyle={{ padding: 16, paddingBottom: bottomInset }}
    columnWrapperStyle={columns > 1 ? { gap: 12, marginBottom: 12 } : undefined}
    ItemSeparatorComponent={columns === 1 ? RowGap : undefined}
    ListHeaderComponent={heading ? <Text style={{ ...UI.heading, marginBottom: 12 }}>{heading}</Text> : null}
    renderItem={({ item }) => <ProductCard product={item} cardWidth={cardWidth}
      isWishlisted={wishlist.includes(item.id)} onToggleWishlist={toggleWishlist}
      onPress={() => openProduct(item)} />}
    ListEmptyComponent={status === 'ready' ? <View style={{ alignItems: 'center', paddingHorizontal: 28, paddingVertical: 36 }}>
      <Ionicons name="search-outline" size={28} color={COLORS.textMuted} />
      <Text style={{ marginTop: 10, color: COLORS.textPrimary, fontSize: 15, fontWeight: '700', textAlign: 'center' }}>No products yet</Text>
      <Text style={{ marginTop: 5, color: COLORS.textSecondary, fontSize: 12, lineHeight: 18, textAlign: 'center' }}>{emptyText}</Text>
    </View> : null}
    ListFooterComponent={<View accessibilityLiveRegion="polite">
      {status === 'loading' && <ActivityIndicator accessibilityLabel="Loading products" />}
      {status === 'error' && <Text>Products could not be loaded.</Text>}
      {(status === 'error' || (status === 'ready' && cursor)) &&
        <TouchableOpacity accessibilityRole="button" style={{ ...UI.action, backgroundColor: COLORS.emeraldSubtle }}
          onPress={() => load(status === 'error' ? request.after : cursor)}>
          <Text style={UI.label}>{status === 'error' ? 'Retry' : 'Load more products'}</Text>
        </TouchableOpacity>}
    </View>} />;
}
