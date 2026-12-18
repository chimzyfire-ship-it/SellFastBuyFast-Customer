import { sharedSandbox } from '../../services/checkoutService';
import { themedSheet, useTheme } from '../../theme/Theme';
import CheckoutSteps from '../../components/CheckoutSteps';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Image,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function CheckoutReviewScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { cart, addresses, selectedAddressId, user } = useApp();
  const { goBack, openModal, currentRoute, popTo } = useNavigation();

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId);
  const selection = currentRoute.params;
  const quote = selection?.quote;
  if (!quote || selection.cart !== cart || selection.address !== selectedAddress ||
      selection.buyer !== user?.id || (quote.expiresAt && Date.parse(quote.expiresAt) <= Date.now())) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.card}>
          <Text style={styles.boldDetailText}>A new delivery quote is needed.</Text>
          <TouchableOpacity accessibilityRole="button" style={styles.changeLinkBtn} onPress={() => popTo('checkout-delivery')}>
            <Text style={styles.changeLinkText}>Check delivery</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const merchantName = cart[0]?.product?.merchant || 'Store';

  const subtotal = quote.subtotalMinor / 100;
  const deliveryFee = quote.feeMinor / 100;
  const total = (quote.subtotalMinor + quote.feeMinor) / 100;

  const handlePayPress = () => {
    openModal('checkout-paystack', { quote });
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" accessibilityRole="button"
          style={styles.headerIconBtn}
          onPress={goBack}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>

        <Text accessibilityRole="header" style={styles.headerTitle}>Order Review</Text>

        <View style={{ width: 44 }} />
      </View>

      {/* Centered Stepper Progress Indicator */}
      <CheckoutSteps step={3}/>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Editorial Section Title */}
        <View style={styles.titleSection}>
          <Text style={styles.titleText}>Check your order</Text>
          <Text style={styles.titleSub}>Confirm your items, delivery address and total.</Text>
        </View>

        {/* Sold by Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardIconCircle}>
              <Ionicons name="storefront-outline" size={16} color={COLORS.emeraldPrimary} />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardKicker}>SOLD BY</Text>
              <Text style={styles.merchantTitleText}>{merchantName}</Text>
            </View>
            {cart[0]?.product?.merchantVerified && <View style={styles.verifiedBadge}>
              <Ionicons name="shield-checkmark" size={11} color={COLORS.emeraldPrimary} />
              <Text style={styles.verifiedBadgeText}>Verified</Text>
            </View>}
          </View>
        </View>

        {/* Destination Address Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardIconCircle}>
              <Ionicons name="location-outline" size={16} color={COLORS.emeraldPrimary} />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardKicker}>DELIVER TO</Text>
              <Text style={styles.boldDetailText}>{selectedAddress.recipient} • {selectedAddress.phone}</Text>
              <Text style={styles.subDetailText}>{selectedAddress.street}, {selectedAddress.city}, {selectedAddress.state}</Text>
            </View>
            <TouchableOpacity onPress={() => popTo('checkout-address')} style={styles.changeLinkBtn}>
              <Text style={styles.changeLinkText}>Change</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Logistics Method Card */}
        <View style={styles.card}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardIconCircle}>
              <Ionicons name="car-outline" size={16} color={COLORS.emeraldPrimary} />
            </View>
            <View style={styles.cardTitleWrap}>
              <Text style={styles.cardKicker}>DELIVERY METHOD</Text>
              <Text style={styles.boldDetailText}>
                Standard doorstep delivery
              </Text>
              <Text style={styles.subDetailText}>
                {[quote.courierName, quote.deliveryEta].filter(Boolean).join(' · ')}
              </Text>
            </View>
            <TouchableOpacity onPress={() => popTo('checkout-delivery')} style={styles.changeLinkBtn}>
              <Text style={styles.changeLinkText}>Change</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Items Summary Card */}
        <View style={styles.card}>
          <Text style={styles.summarySectionTitle}>Order Items ({cart.length})</Text>
          <View style={styles.itemsList}>
            {cart.map((item, idx) => (
              <View key={idx} style={styles.itemRow}>
                <View style={styles.itemThumbWrapper}>
                  {item.product.image && <Image source={{ uri: item.product.image }} style={styles.itemThumb} resizeMode="cover" />}
                </View>
                <View style={styles.itemInfoCol}>
                  <Text style={styles.itemNameText} numberOfLines={1}>
                    {item.product.name}
                  </Text>
                  <Text style={styles.itemMetaText}>Qty: {item.quantity} {item.size && !/^(default|standard)$/i.test(item.size) ? `• Size ${item.size}` : ''}</Text>
                  <Text style={styles.itemPriceText}>{item.product.formattedPrice}</Text>
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Final Price Breakdown Card */}
        <View style={styles.card}>
          <Text style={styles.summarySectionTitle}>Order Total</Text>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Items Subtotal</Text>
            <Text style={styles.priceVal}>₦ {subtotal.toLocaleString()}</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Delivery</Text>
            <Text style={styles.priceVal}>₦ {deliveryFee.toLocaleString()}</Text>
          </View>

          {quote.includedVatMinor != null && (
            <View style={styles.priceRow}>
              <Text style={styles.priceLabel}>VAT included in total</Text>
              <Text style={styles.priceVal}>₦ {(quote.includedVatMinor / 100).toLocaleString()}</Text>
            </View>
          )}
          <View style={styles.divider} />

          <View style={styles.totalPriceRow}>
            <Text style={styles.totalPriceLabel}>Total (NGN)</Text>
            <Text style={styles.totalPriceVal}>₦ {total.toLocaleString()}</Text>
          </View>
        </View>
      </ScrollView>

      {/* Sticky Bottom Action */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.payBtn}
          activeOpacity={0.88}
          onPress={handlePayPress}
        >
          <Ionicons name="construct-outline" size={16} color={COLORS.goldAccent} />
          <Text style={styles.payBtnText}>{sharedSandbox ? 'Test payment' : process.env.EXPO_PUBLIC_PAYMENT_MODE === 'paystack' ? 'Pay' : 'Payment demo'} ₦ {total.toLocaleString()}</Text>
          <View style={styles.btnIconBadge}>
            <Ionicons name="arrow-forward" size={14} color={COLORS.emeraldPrimary} />
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: UI.topBar,
  headerIconBtn: UI.iconButton,
  headerTitle: UI.topTitle,
  scrollContent: {
    padding: 18,
    paddingBottom: 24,
    gap: 14,
  },
  titleSection: {
    marginBottom: 4,
  },
  titleText: {
    fontSize: 22,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    letterSpacing: -0.3,
  },
  titleSub: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  cardIconCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 56, 44, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitleWrap: {
    flex: 1,
  },
  cardKicker: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 1,
    marginBottom: 3,
  },
  merchantTitleText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  boldDetailText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  subDetailText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
    lineHeight: 16,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.warmSurface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  verifiedBadgeText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  changeLinkBtn: {
    paddingVertical: 4,
    paddingHorizontal: 8,
  },
  changeLinkText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  summarySectionTitle: {
    fontSize: 15,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    marginBottom: 12,
  },
  itemsList: {
    gap: 10,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 4,
  },
  itemThumbWrapper: {
    width: 52,
    height: 52,
    borderRadius: 12,
    backgroundColor: COLORS.cardBg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemThumb: {
    width: '100%',
    height: '100%',
  },
  itemInfoCol: {
    flex: 1,
  },
  itemNameText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  itemMetaText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemPriceText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
    marginTop: 2,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  priceLabel: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  priceVal: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 10,
  },
  totalPriceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  totalPriceLabel: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  totalPriceVal: {
    fontSize: 17,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
  },
  bottomBar: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 10,
  },
  payBtn: {
    backgroundColor: COLORS.brand,
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  payBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  btnIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.goldAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
