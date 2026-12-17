import { themedSheet, useTheme } from '../../theme/Theme';
import CheckoutSteps from '../../components/CheckoutSteps';
import { unitPriceMinor, bagSubtotalMinor } from '../../services/cartPricing';
import React, { useEffect, useState } from 'react';
import { getDeliveryQuote } from '../../services/checkoutService';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function CheckoutDeliveryScreen() {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { cart, user, addresses, selectedAddressId, acceptQuotedPrices } = useApp();
  const address = addresses.find(item => item.id === selectedAddressId);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState(null);
  useEffect(() => {
    let active = true;
    getDeliveryQuote(cart, address).then(
      quote => { if (active) setResult({ cart, address, buyer: user?.id, attempt, quote }); },
      err => { if (active) setResult({ cart, address, buyer: user?.id, attempt, error: err.message || 'Could not get a delivery quote.' }); },
    );
    return () => { active = false; };
  }, [cart, address, user?.id, attempt]);
  const current = result?.cart === cart && result.address === address && result.buyer === user?.id && result.attempt === attempt ? result : null;
  const quote = current?.quote;
  const prices = new Map(quote?.itemPrices?.map(item => [item.variantId, item.unitPriceMinor]));
  const completePrices = cart.every(line => Number.isSafeInteger(prices.get(line.product.defaultVariantId)));
  const changed = quote && (quote.subtotalMinor !== bagSubtotalMinor(cart) ||
    (completePrices && cart.some(line => prices.get(line.product.defaultVariantId) !== unitPriceMinor(line.product))));
  const { navigate, goBack, popTo } = useNavigation();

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

        <Text accessibilityRole="header" style={styles.headerTitle}>Delivery Method</Text>

        <View style={{ width: 44 }} />
      </View>

      {/* Centered Stepper Progress Indicator */}
      <CheckoutSteps step={2}/>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {!!address && <View style={[UI.surface, {padding:16,marginBottom:14,gap:6}]}>
          <Text style={UI.label}>Deliver to {address.recipient}</Text>
          <Text style={UI.body}>{[address.street,address.city,address.state].filter(Boolean).join(', ')}</Text>
        </View>}
        <View style={styles.deliveryCard} accessibilityLiveRegion="polite">
          <Text style={styles.titleText}>Standard doorstep delivery</Text>
          {!current && <><ActivityIndicator color={COLORS.emeraldPrimary} /><Text style={styles.methodDesc}>Checking delivery to your address…</Text></>}
          {quote && <>
            <Text style={styles.methodPrice}>₦ {(quote.feeMinor / 100).toLocaleString()}</Text>
            <Text style={styles.methodDesc}>{quote.demo ? 'Sample delivery fee for this demo.' : quote.courierName}</Text>
            {changed && <Text accessibilityRole="alert" style={styles.methodDesc}>
              Item prices have changed. The updated subtotal is ₦ {(quote.subtotalMinor / 100).toLocaleString()}. {completePrices ? 'Review your bag before continuing.' : 'Remove and add the items again to refresh their prices.'}
            </Text>}
            {quote.pickupDate && <Text style={styles.methodDesc}>Estimated pickup {quote.pickupDate}</Text>}
            {quote.deliveryEta && <Text style={styles.methodDesc}>Courier estimate · {quote.deliveryEta}</Text>}
          </>}
          {current?.error && <Text accessibilityRole="alert" style={styles.methodDesc}>{current.error}</Text>}
        </View>
        {!!quote && <View style={[UI.surface,{gap:10, padding:16,marginTop:14}]}>
          {[['Items',quote.subtotalMinor],['Delivery',quote.feeMinor],['Total',quote.subtotalMinor+quote.feeMinor]].map(([label,minor]) =>
            <View key={label} style={{flexDirection:'row',justifyContent:'space-between',flexWrap:'wrap',gap:4}}>
              <Text style={label === 'Total' ? UI.heading : UI.body}>{label}</Text>
              <Text style={label === 'Total' ? UI.heading : UI.body}>₦{(minor / 100).toLocaleString('en-NG')}</Text>
            </View>)}
        </View>}
        <TouchableOpacity accessibilityRole="button" onPress={() => popTo('checkout-address')} style={styles.linkButton}>
          <Text style={styles.methodTitle}>Change address</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Sticky Bottom Action */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.continueBtn}
          activeOpacity={0.88}
          disabled={!current}
          accessibilityRole="button"
          accessibilityState={{ disabled: !current }}
          onPress={() => {
            if (changed) {
              if (completePrices) acceptQuotedPrices(cart, prices);
              popTo('bag');
            } else if (quote) navigate('checkout-review', current);
            else setAttempt(value => value + 1);
          }}
        >
          <Text style={styles.continueBtnText}>{changed ? 'Review bag' : quote ? 'Review order' : current?.error ? 'Retry quote' : 'Checking delivery…'}</Text>
          <View style={styles.btnIconBadge}>
            <Ionicons name="arrow-forward" size={14} color={COLORS.emeraldPrimary} />
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  linkButton: { minHeight: 44, justifyContent: 'center' },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: UI.topBar,
  headerIconBtn: UI.iconButton,
  headerTitle: UI.topTitle,
  scrollContent: {
    padding: 20,
    paddingBottom: 24,
  },
  titleText: {
    fontSize: 22,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    letterSpacing: -0.3,
  },
  deliveryCard: {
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
  methodTitle: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  methodPrice: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
  },
  methodDesc: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    lineHeight: 17,
    marginTop: 6,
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
  continueBtn: {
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
  continueBtnText: {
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
