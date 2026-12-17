import React from 'react';
import { ScrollView, View } from 'react-native';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';
import ProductCard from './ProductCard';
import { SectionLink } from './DepartmentStrip';

export default function ProductShelf({ title, products, onPress, onSeeAll }) {
  const { wishlist, toggleWishlist, addToCart } = useApp();
  const { navigate } = useNavigation();
  if (!products.length) return null;
  return (
    <View>
      <SectionLink title={title} action={onSeeAll ? 'See all' : null} onPress={onSeeAll} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={{ gap: 12, paddingHorizontal: 16, paddingBottom: 14 }}
      >
        {products.slice(0, 8).map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            cardWidth={158}
            onAddToBag={item => addToCart(item)}
            isWishlisted={wishlist.includes(product.id)}
            onToggleWishlist={toggleWishlist}
            onPress={onPress || ((item) => navigate('product-detail', { productId: item.id, product: item }))}
          />
        ))}
      </ScrollView>
    </View>
  );
}
