import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { Image, Pressable, ScrollView, Share, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import AppModal from './AppModal';
import WishlistIcon from './WishlistIcon';

import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

export default function ProductQuickLookModal() {
  const { COLORS, UI } = useTheme();
  const s = useStyles();
  const { wishlist, toggleWishlist, addToCart, showToast } = useApp();
  const { activeModal, closeModal, navigate } = useNavigation();
  const { bottom } = useSafeAreaInsets();
  if (activeModal?.name !== 'product-quicklook') return null;
  const { product, imageSource } = activeModal.params;
  const saved = wishlist.includes(product.id);
  const unavailable = product.inStock === false || product.merchantVacationMode;
  const details = () => navigate('product-detail', { productId: product.id, product });
  const share = async () => {
    try {
      await Share.share({ message: product.name + ' on SellFastBuyFast · ' + product.formattedPrice });
    } catch {
      closeModal();
      showToast('Sharing is unavailable on this device.');
    }
  };
  return (
    <AppModal visible transparent animationType="slide" onRequestClose={closeModal}>
      <View style={s.overlay}>
        <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={closeModal} />
        <View style={s.sheet} accessibilityViewIsModal>
          <View style={s.top}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Close preview"
              style={UI.iconButton}
              onPress={closeModal}
            >
              <Ionicons name="close" size={22} color={COLORS.emeraldPrimary} />
            </TouchableOpacity>
            <View style={{ flex: 1 }} />
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Share product"
              style={UI.iconButton}
              onPress={share}
            >
              <Ionicons name="share-outline" size={21} color={COLORS.emeraldPrimary} />
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel={saved ? 'Remove from saved items' : 'Save for later'}
              accessibilityState={{ selected: saved }}
              style={UI.iconButton}
              onPress={() => toggleWishlist(product)}
            >
              <WishlistIcon selected={saved} size={22} />
            </TouchableOpacity>
          </View>
          <ScrollView contentContainerStyle={{ gap: 9, paddingHorizontal: 20, paddingBottom: bottom + 18 }}>
            {!!imageSource && <Image source={imageSource} style={s.photo} resizeMode="contain" />}
            {!!product.merchant && <Text style={UI.body}>{product.merchant}</Text>}
            <Text accessibilityRole="header" style={UI.heading}>
              {product.name}
            </Text>
            <Text style={UI.title}>{product.formattedPrice}</Text>
            {unavailable && (
              <Text style={UI.label}>{product.merchantVacationMode ? 'Store away' : 'Sold out'}</Text>
            )}
            {!!product.description && (
              <Text numberOfLines={3} style={UI.body}>
                {product.description}
              </Text>
            )}
            <TouchableOpacity accessibilityRole="button" style={UI.action} onPress={details}>
              <Text style={UI.actionText}>View product</Text>
              <Ionicons name="arrow-forward" size={18} color={COLORS.goldLight} />
            </TouchableOpacity>
            {!unavailable && !product.variants && (
              <TouchableOpacity
                accessibilityRole="button"
                style={[UI.action, { backgroundColor: COLORS.emeraldSubtle }]}
                onPress={() => {
                  closeModal();
                  addToCart(product, product.colors?.[0], product.sizes?.[0]);
                }}
              >
                <Text style={UI.label}>Add to bag</Text>
              </TouchableOpacity>
            )}
          </ScrollView>
        </View>
      </View>
    </AppModal>
  );
}
const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
    alignItems: 'center',
    backgroundColor: 'rgba(5,32,25,0.5)',
  },
  sheet: {
    width: '100%',
    maxWidth: 520,
    maxHeight: '90%',
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    backgroundColor: COLORS.surface,
  },
  top: { flexDirection: 'row', gap: 8, padding: 14 },
  photo: { height: 210, width: '100%' },
}));
