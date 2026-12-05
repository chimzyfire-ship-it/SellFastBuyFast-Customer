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
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function CheckoutDeliveryScreen() {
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
  const { navigate, goBack } = useNavigation();

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.headerIconBtn}
          onPress={goBack}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Delivery Method</Text>

        <View style={{ width: 38 }} />
      </View>

      {/* Centered Stepper Progress Indicator */}
      <View style={styles.stepperContainer}>
        <View style={styles.stepItem}>
          <View style={[styles.stepCircle, styles.stepCircleCompleted]}>
            <Ionicons name="checkmark" size={14} color="#FFFFFF" />
          </View>
          <Text style={[styles.stepLabel, styles.stepLabelCompleted]}>Address</Text>
        </View>

        <View style={[styles.stepConnector, styles.stepConnectorActive]} />

        <View style={styles.stepItem}>
          <View style={[styles.stepCircle, styles.stepCircleActive]}>
            <Text style={styles.stepNumActive}>2</Text>
          </View>
          <Text style={[styles.stepLabel, styles.stepLabelActive]}>Delivery</Text>
        </View>

        <View style={[styles.stepConnector, styles.stepConnectorInactive]} />

        <View style={styles.stepItem}>
          <View style={styles.stepCircle}>
            <Text style={styles.stepNum}>3</Text>
          </View>
          <Text style={styles.stepLabel}>Payment</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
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
        <TouchableOpacity accessibilityRole="button" onPress={() => navigate('checkout-address')} style={styles.linkButton}>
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
              navigate('bag');
            } else if (quote) navigate('checkout-review', current);
            else setAttempt(value => value + 1);
          }}
        >
          <Text style={styles.continueBtnText}>{changed ? 'Review bag' : quote ? 'Review order' : current?.error ? 'Retry quote' : 'Checking delivery…'}</Text>
          <View style={styles.btnIconBadge}>
            <Ionicons name="arrow-forward" size={14} color="#0F382C" />
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  linkButton: { minHeight: 44, justifyContent: 'center' },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: {
    height: 52,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8E1',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F5F3ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8E1',
  },
  stepItem: {
    alignItems: 'center',
    gap: 4,
  },
  stepCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: '#F5F3ED',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE8E1',
  },
  stepCircleActive: {
    backgroundColor: '#0F382C',
    borderColor: '#0F382C',
  },
  stepCircleCompleted: {
    backgroundColor: '#157347',
    borderColor: '#157347',
  },
  stepNum: {
    fontSize: 11.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#7E827A',
  },
  stepNumActive: {
    fontSize: 11.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#FFFFFF',
  },
  stepLabel: {
    fontSize: 10.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#7E827A',
  },
  stepLabelActive: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
  },
  stepLabelCompleted: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#157347',
  },
  stepConnector: {
    width: 36,
    height: 2,
    marginHorizontal: 8,
    marginTop: -16,
  },
  stepConnectorActive: {
    backgroundColor: '#157347',
  },
  stepConnectorInactive: {
    backgroundColor: '#ECE8E1',
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 110,
  },
  titleText: {
    fontSize: 22,
    fontFamily: 'PlayfairDisplay-Bold',
    fontWeight: '700',
    color: '#0F382C',
    letterSpacing: -0.3,
  },
  deliveryCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECE8E1',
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
    fontWeight: '700',
    color: '#1A1D1A',
  },
  methodPrice: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#0F382C',
  },
  methodDesc: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: '#5C6057',
    lineHeight: 17,
    marginTop: 6,
  },
  bottomBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#ECE8E1',
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 24 : 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 10,
  },
  continueBtn: {
    backgroundColor: '#0F382C',
    height: 52,
    borderRadius: 26,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: '#0F382C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 4,
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
  btnIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#C69B56',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
