import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import { fetchLiveProducts } from '../services/catalogService';
import ProductCard from './ProductCard';

// Callers key the list by the search or store so a late page cannot replace a new query.
export default function CatalogueResults({
  query,
  merchantId,
  emptyText,
  heading,
  cardWidth: providedCardWidth,
  debounceMs = 300,
}) {
  const { wishlist, toggleWishlist } = useApp();
  const { navigate } = useNavigation();
  const { width } = useWindowDimensions();
  const cardWidth = providedCardWidth ?? Math.floor((width - 44) / 2);
  const [items, setItems] = useState([]);
  const [request, setRequest] = useState({ after: null });
  const [cursor, setCursor] = useState(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    let active = true;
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
  return <FlatList data={items} numColumns={2} keyExtractor={item => item.id}
    style={{ flex: 1 }}
    keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
    contentContainerStyle={{ padding: 16, paddingBottom: 24 }}
    columnWrapperStyle={{ gap: 12, marginBottom: 12 }}
    ListHeaderComponent={heading ? <Text style={{ marginBottom: 12, fontSize: 18, fontWeight: '600' }}>{heading}</Text> : null}
    renderItem={({ item }) => <ProductCard product={item} cardWidth={cardWidth}
      isWishlisted={wishlist.includes(item.id)} onToggleWishlist={toggleWishlist}
      onPress={() => navigate('product-detail', { productId: item.id })} />}
    ListEmptyComponent={status === 'ready' ? <Text>{emptyText}</Text> : null}
    ListFooterComponent={<View accessibilityLiveRegion="polite">
      {status === 'loading' && <ActivityIndicator accessibilityLabel="Loading products" />}
      {status === 'error' && <Text>Products could not be loaded.</Text>}
      {(status === 'error' || (status === 'ready' && cursor)) &&
        <TouchableOpacity accessibilityRole="button" style={{ padding: 14, alignItems: 'center' }}
          onPress={() => load(status === 'error' ? request.after : cursor)}>
          <Text>{status === 'error' ? 'Retry' : 'Load more products'}</Text>
        </TouchableOpacity>}
    </View>} />;
}
