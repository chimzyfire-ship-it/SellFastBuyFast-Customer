import { themedSheet, useTheme } from '../../theme/Theme';
import EmptyShopping from '../../components/EmptyShopping';
import React from 'react';
import { bagSubtotalMinor, bagLineKey } from '../../services/cartPricing';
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

function variantLabel(item) {
  return [item.size,item.color].filter(value=>value && !/^(default|standard)$/i.test(value)).join(' · ');
}

export default function BagScreen() {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { cart, updateCartQuantity, removeFromCart } = useApp();
  const { navigate, goBack, currentRoute, updateCurrentParams } = useNavigation();
  const scroll = React.useRef(null);
  const [highlight, setHighlight] = React.useState(null);
  const focusLine = currentRoute.params?.focusLine;

  // Use measured offsets so wrapped names and options cannot shift the target.
  const showLine = event => {
    const y = event.nativeEvent.layout.y;
    scroll.current?.scrollTo({ y: Math.max(0, y - 12), animated: false });
    setHighlight(focusLine);
    updateCurrentParams({ focusLine: undefined });
  };

  React.useEffect(() => {
    if (!highlight) return;
    const timer = setTimeout(() => setHighlight(null), 2500);
    return () => clearTimeout(timer);
  }, [highlight]);

  const unavailable = cart.some(line => line.product.inStock === false || line.product.merchantVacationMode);
  const subtotal = bagSubtotalMinor(cart) / 100;
  const currentMerchantName = cart[0]?.product?.merchant || 'Store';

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

        <Text accessibilityRole="header" style={styles.headerTitle}>
          Bag ({cart.reduce((a, b) => a + b.quantity, 0)})
        </Text>

        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        ref={scroll}
        contentContainerStyle={cart.length ? styles.scrollContent : undefined}
        showsVerticalScrollIndicator={false}
      >
        {cart.length > 0 ? (
          <>
            {/* Merchant Fulfillment Banner Card */}
            <View style={styles.merchantCard}>
              <View style={styles.merchantIconWrapper}>
                <Ionicons name="storefront-outline" size={17} color={COLORS.emeraldPrimary} />
              </View>
              <View style={styles.merchantTextWrap}>
                <Text style={styles.merchantSubLabel}>Sold by</Text>
                <Text style={styles.merchantNameText}>{currentMerchantName}</Text>
              </View>
              {cart[0].product.merchantVerified && <View style={styles.verifiedTag}>
                <Ionicons name="shield-checkmark" size={11} color={COLORS.emeraldPrimary} />
                <Text style={styles.verifiedTagText}>Verified</Text>
              </View>}
            </View>

            {/* Cart Items List */}
            {cart.map(item => {
              const key = bagLineKey(item);
              return (
                <View key={key} onLayout={focusLine === key ? showLine : undefined}
                  style={[styles.cartItemCard, highlight === key && styles.highlight]}>
                  <View style={styles.itemImgWrapper}>
                    {item.product.image && <Image source={{ uri: item.product.image }} style={styles.itemImg} resizeMode="contain" />}
                  </View>

                  <View style={styles.itemDetailsCol}>
                    {(item.product.inStock === false || item.product.merchantVacationMode) && <Text style={{...UI.label,color:COLORS.badgeRed}}>Unavailable</Text>}
                    <Text style={styles.itemName} numberOfLines={2}>
                      {item.product.name}
                    </Text>

                    {!!variantLabel(item) && <Text style={styles.itemVariant}>{variantLabel(item)}</Text>}
                    <Text style={styles.itemPrice}>{item.product.formattedPrice}</Text>

                    {/* Quantity Stepper & Remove */}
                    <View style={styles.actionRow}>
                      <View style={styles.qtyControlBox}>
                        <TouchableOpacity accessibilityRole="button"
                          style={styles.qtyBtn}
                          accessibilityLabel={'Decrease quantity of ' + (item.product.name)}
                          onPress={() => updateCartQuantity(key, item.quantity - 1)}

                        >
                          <Ionicons name="remove" size={14} color={COLORS.emeraldPrimary} />
                        </TouchableOpacity>

                        <Text style={styles.qtyCount}>{item.quantity}</Text>

                        <TouchableOpacity accessibilityRole="button"
                          style={styles.qtyBtn}
                          accessibilityLabel={'Increase quantity of ' + (item.product.name)}
                          onPress={() => updateCartQuantity(key, item.quantity + 1)}

                        >
                          <Ionicons name="add" size={14} color={COLORS.emeraldPrimary} />
                        </TouchableOpacity>
                      </View>

                      <TouchableOpacity accessibilityLabel={`Remove ${item.product.name} from bag`} accessibilityRole="button"
                        style={styles.trashBtn}
                        onPress={() => removeFromCart(key)}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                      >
                        <Ionicons name="trash-outline" size={17} color={COLORS.badgeRed} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })}

            {/* Order Summary Card */}
            <View style={styles.cardContainer}>
              <Text style={styles.summaryTitle}>Order Summary</Text>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal</Text>
                <Text style={styles.summaryValue}>₦ {subtotal.toLocaleString()}</Text>
              </View>

              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Delivery</Text>
                <Text style={styles.summaryValue}>Calculated at checkout</Text>
              </View>

              <View style={styles.divider} />

              <View style={styles.totalRow}>
                <Text style={styles.totalLabel}>Total before delivery</Text>
                <Text style={styles.totalValue}>₦ {subtotal.toLocaleString()}</Text>
              </View>
            </View>
          </>
        ) : (
          <EmptyShopping/>
        )}
      </ScrollView>

      {/* Sticky Bottom Checkout Action */}
      {cart.length > 0 && (
        <View style={styles.bottomCheckoutBar}>
          <TouchableOpacity
            accessibilityRole="button"
            disabled={unavailable}
            style={[styles.checkoutBtn,unavailable && {backgroundColor:COLORS.textSecondary}]}
            activeOpacity={0.88}
            onPress={() => navigate('checkout-address')}
          >
            <Text style={styles.checkoutBtnText}>
              {unavailable ? 'Remove unavailable items' : 'Proceed to Checkout'}
            </Text>
            <View style={styles.checkoutIconBadge}>
              <Ionicons name="arrow-forward" size={14} color={COLORS.emeraldPrimary} />
            </View>
          </TouchableOpacity>
        </View>
      )}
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
    padding: 14,
    paddingBottom: 24,
  },
  merchantCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  merchantIconWrapper: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 56, 44, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  merchantTextWrap: {
    flex: 1,
  },
  merchantSubLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
  },
  merchantNameText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.warmSurface,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  verifiedTagText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  highlight: { backgroundColor: COLORS.emeraldSubtle, borderColor: COLORS.emeraldPrimary },
  cartItemCard: {
    marginBottom: 12,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 12,
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  itemImgWrapper: {
    width: 72,
    height: 72,
    borderRadius: 14,
    backgroundColor: COLORS.cardBg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  itemImg: {
    width: '100%',
    height: '100%',
  },
  itemDetailsCol: {
    flex: 1,
    justifyContent: 'space-between',
  },
  itemName: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  itemVariant: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  itemPrice: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
    marginTop: 3,
  },
  actionRow: {
    flexWrap:'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
  },
  qtyControlBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 14,
    gap: 0,
  },
  qtyBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.06,
    shadowRadius: 2,
    elevation: 1,
  },
  qtyCount: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    minWidth: 16,
    textAlign: 'center',
  },
  trashBtn: {
    ...UI.iconButton, backgroundColor:'transparent',
  },
  cardContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  summaryTitle: {
    fontSize: 16,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    marginBottom: 12,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryLabel: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 10,
  },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  totalLabel: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  totalValue: {
    fontSize: 17,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
  },
  bottomCheckoutBar: {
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
  checkoutBtn: {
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
  checkoutBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  checkoutIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.goldAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
