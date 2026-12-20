import React, { useState } from 'react';
import { Platform, ScrollView, View, useWindowDimensions } from 'react-native';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import { useTheme } from '../theme/Theme';
import ProductCard from './ProductCard';
import { SectionLink } from './DepartmentStrip';
import { PRODUCT_GAP, PRODUCT_INSET, shelfLayout } from './productLayout';

export default function ProductShelf({ title, products, onPress, onSeeAll }) {
  const { wishlist, toggleWishlist, addToCart } = useApp();
  const { navigate } = useNavigation();
  const { COLORS } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const [measured, setMeasured] = useState(0);
  const [position, setPosition] = useState(0);
  const items = products.slice(0, 8);
  if (!items.length) return null;
  const viewport = measured || width;
  const { columns, cardWidth, step } = shelfLayout(viewport, items.length, fontScale);
  const stops = items.length - columns + 1;
  const single = items.length === 1 && fontScale <= 1.3 && viewport >= 320;
  return (
    <View onLayout={event => setMeasured(event.nativeEvent.layout.width)}>
      <SectionLink title={title} action={onSeeAll ? 'See all' : null} onPress={onSeeAll} />
      <ScrollView
        key={step}
        horizontal
        showsHorizontalScrollIndicator={false}
        scrollEnabled={stops > 1}
        snapToInterval={step}
        decelerationRate="fast"
        onScroll={event => setPosition(Math.round(event.nativeEvent.contentOffset.x / step))}
        scrollEventThrottle={80}
        style={{ marginHorizontal: PRODUCT_INSET, ...(Platform.OS === 'web' && { scrollSnapType: 'x mandatory' }) }}
        contentContainerStyle={{ gap: PRODUCT_GAP }}
      >
        {items.map(product => (
          <ProductCard
            key={product.id}
            product={product}
            horizontal={single}
            cardWidth={cardWidth}
            onAddToBag={item => addToCart(item)}
            isWishlisted={wishlist.includes(product.id)}
            onToggleWishlist={toggleWishlist}
            onPress={onPress || ((item) => navigate('product-detail', { productId: item.id, product: item }))}
          />
        ))}
      </ScrollView>
      {stops > 1 && (
        <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 5, marginVertical: 10 }}>
          {Array.from({ length: stops }, (_, i) => {
            const current = i === Math.max(0, Math.min(position, stops - 1));
            return <View key={i} style={{ width: current ? 14 : 5, height: 5, borderRadius: 3,
              backgroundColor: current ? COLORS.emeraldPrimary : COLORS.border }} />;
          })}
        </View>
      )}
    </View>
  );
}
