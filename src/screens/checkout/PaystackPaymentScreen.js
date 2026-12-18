import { sharedSandbox } from '../../services/checkoutService';
import { themedSheet, useTheme } from '../../theme/Theme';
import { FONT } from '../../theme/colors';
import AppModal from '../../components/AppModal';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as WebBrowser from 'expo-web-browser';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { createCheckout, initializePayment, redirectUrl } from '../../services/checkoutService';

WebBrowser.maybeCompleteAuthSession();
const PAYMENTS_DEFERRED = process.env.EXPO_PUBLIC_PAYMENT_MODE !== 'paystack';

export default function PaystackPaymentScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { user, cart, addresses, selectedAddressId } = useApp();
  const { activeModal, closeModal, navigate } = useNavigation();
  const visible = activeModal?.name === 'checkout-paystack' || activeModal?.name === 'paystack-gateway';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [pendingPayment, setPendingPayment] = useState(null);

  useEffect(() => {
    if (!visible) {
      setBusy(false);
      setError('');
      setPendingPayment(null);
    }
  }, [visible]);

  if (!visible) return null;

  const quote = activeModal?.params?.quote;
  const totalAmount = quote ? (quote.subtotalMinor + quote.feeMinor) / 100 : null;
  const address = addresses.find((item) => item.id === selectedAddressId);

  const continueVerification = (payment) => {
    closeModal();
    navigate('checkout-processing', {
      orderId: payment.orderId,
      paymentRef: payment.reference,
    });
  };

  const startPayment = async () => {
    if (busy) return;
    if (!pendingPayment && (!quote || (quote.expiresAt && Date.parse(quote.expiresAt) <= Date.now()))) {
      closeModal();
      navigate('checkout-delivery');
      return;
    }
    if (PAYMENTS_DEFERRED) {
      const paymentRef = `DEMO-${Math.floor(100000 + Math.random() * 900000)}`;
      const orderId = `DEMO-ORD-${Date.now()}`;
      const merchantName = cart[0]?.product?.merchant || 'Store';
      const deliveryFee = quote.feeMinor / 100;
      closeModal();
      navigate('checkout-processing', {
        demo: true,
        paymentRef,
        orderId,
        order: {
          id: orderId,
          totalAmount,
          subtotalMinor: quote.subtotalMinor,
          deliveryFeeMinor: quote.feeMinor,
          totalAmountMinor: quote.subtotalMinor + quote.feeMinor,
          includedVatMinor: quote.includedVatMinor ?? null,
          merchantName,
          status: 'Placed',
          apiStatus: 'demo',
          date: new Date().toISOString(),
          deliveryFee,
          deliveryMethod: 'Standard doorstep delivery',
          estimatedDelivery: quote.deliveryEta || 'Demo delivery',
          shippingAddress: address,
          items: cart,
        },
      });
      return;
    }
    setBusy(true);
    setError('');
    try {
      if (!address) throw new Error('Select a delivery address before payment.');
      if (pendingPayment) {
        const result = await WebBrowser.openAuthSessionAsync(pendingPayment.authorizationUrl, redirectUrl);
        if (result.type === 'success') continueVerification(pendingPayment);
        return;
      }
      const checkout = await createCheckout(cart, address, quote.id);
      if (sharedSandbox) {
        continueVerification(checkout);
        return;
      }
      let authorizationUrl = checkout.paymentAuthorizationUrl;
      let reference = checkout.reference;
      if (!authorizationUrl) {
        const initialized = await initializePayment(checkout.orderId);
        authorizationUrl = initialized.authorizationUrl;
        reference = initialized.reference;
      }

      const payment = { orderId: checkout.orderId, reference, authorizationUrl };
      setPendingPayment(payment);
      const result = await WebBrowser.openAuthSessionAsync(authorizationUrl, redirectUrl);
      if (result.type === 'success') {
        continueVerification(payment);
      } else {
        setError('The Paystack window closed before confirmation. You can safely check the payment status or try again.');
      }
    } catch (err) {
      if (err.code === 'DELIVERY_QUOTE_STALE') {
        closeModal();
        navigate('checkout-delivery');
      } else {
        setError(err.message || 'Unable to start Paystack checkout.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppModal onRequestClose={() => { if (!busy) closeModal(); }} visible={visible} animationType="slide" transparent={false}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button" style={styles.closeButton} onPress={closeModal} disabled={busy}>
            <Ionicons name="close" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{sharedSandbox ? 'Test checkout' : PAYMENTS_DEFERRED ? 'Payment Demo' : 'Secure Paystack Checkout'}</Text>
          <View style={styles.lockBadge}>
            <Ionicons name="lock-closed" size={14} color={COLORS.goldAccent} />
          </View>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <View style={styles.amountCard}>
            <Text style={styles.eyebrow}>ORDER TOTAL</Text>
            <Text style={styles.amount}>{totalAmount === null ? 'Refresh your quote' : '₦ ' + totalAmount.toLocaleString()}</Text>
            <Text style={styles.email}>{user?.email}</Text>
          </View>

          <View style={styles.providerCard}>
            <View style={styles.providerIcon}>
              <Ionicons name="open-outline" size={24} color={COLORS.emeraldPrimary} />
            </View>
            <View style={styles.providerCopy}>
              <Text style={styles.providerTitle}>{sharedSandbox ? 'Shared test order' : PAYMENTS_DEFERRED ? 'Demo checkout' : 'Payment opens on Paystack'}</Text>
              <Text style={styles.providerText}>
                {sharedSandbox ? 'This order will appear in the local merchant and admin portals. No money will be charged.' : PAYMENTS_DEFERRED
                  ? 'No money will be charged. This is a preview of checkout.'
                  : "Choose an available payment method on Paystack and return here for confirmation."}
              </Text>
            </View>
          </View>

          <View style={styles.noteCard}>
            <Ionicons name="calculator-outline" size={18} color={COLORS.goldDark} />
            <Text style={styles.noteText}>
              {sharedSandbox ? 'This order will appear in the local merchant and admin portals. No money will be charged.' : PAYMENTS_DEFERRED
                ? 'Demo orders are for testing only. Stores will not fulfil them.'
                : 'We’ll check stock, delivery and the total again before you pay.'}
            </Text>
          </View>

          {!!error && (
            <View style={styles.errorCard}>
              <Ionicons name="alert-circle-outline" size={18} color={COLORS.badgeRed} />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.payButton, busy && styles.disabled]}
            onPress={startPayment}
            disabled={busy}
            accessibilityRole="button"
            accessibilityState={{ disabled: busy, busy }}
          >
            {busy ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name="shield-checkmark" size={19} color={COLORS.goldAccent} />
                <Text style={styles.payButtonText}>
                  {sharedSandbox ? 'Simulate payment' : PAYMENTS_DEFERRED ? 'Complete Demo Payment' : pendingPayment ? 'Reopen Paystack' : 'Continue to Paystack'}
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
              </>
            )}
          </TouchableOpacity>

          {pendingPayment && (
            <TouchableOpacity style={styles.verifyButton} onPress={() => continueVerification(pendingPayment)} disabled={busy}>
              <Text style={styles.verifyButtonText}>Check payment status</Text>
            </TouchableOpacity>
          )}
        </ScrollView>
      </SafeAreaView>
    </AppModal>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { height: 58, paddingHorizontal: 16, backgroundColor: COLORS.emeraldDark, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  closeButton: { width: 44, height: 44, borderRadius: 22, backgroundColor: 'rgba(255,255,255,0.1)', alignItems: 'center', justifyContent: 'center' },
  headerTitle: { color: '#FFFFFF', fontSize: 14, fontFamily: 'PlusJakartaSans-Bold',  },
  lockBadge: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, borderColor: 'rgba(198,155,86,0.45)', alignItems: 'center', justifyContent: 'center' },
  content: { flexGrow: 1, padding: 20, gap: 14, justifyContent: 'center' },
  amountCard: { backgroundColor: COLORS.brand, borderRadius: 24, padding: 24, alignItems: 'center' },
  eyebrow: { color: COLORS.goldLight, fontSize: 12, letterSpacing: 1.2, fontFamily: 'PlusJakartaSans-ExtraBold' },
  amount: { color: '#FFFFFF', fontSize: 32, fontFamily: 'PlusJakartaSans-ExtraBold',  marginVertical: 6 },
  email: { color: 'rgba(255,255,255,0.75)', fontFamily: FONT.regular, fontSize: 12 },
  providerCard: { backgroundColor: COLORS.surface, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: COLORS.borderLight, flexDirection: 'row', gap: 14 },
  providerIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: COLORS.background, alignItems: 'center', justifyContent: 'center' },
  providerCopy: { flex: 1 },
  providerTitle: { color: COLORS.emeraldPrimary, fontSize: 15, fontFamily: 'PlusJakartaSans-Bold',  marginBottom: 5 },
  providerText: { color: COLORS.textSecondary, fontFamily: FONT.regular, fontSize: 12, lineHeight: 18 },
  noteCard: { backgroundColor: COLORS.warmSurface, borderRadius: 16, padding: 14, flexDirection: 'row', gap: 10, borderWidth: 1, borderColor: '#F0DFC0' },
  noteText: { flex: 1, color: COLORS.goldDark, fontFamily: FONT.regular, fontSize: 12, lineHeight: 17 },
  errorCard: { backgroundColor: COLORS.warningSurface, borderRadius: 14, padding: 12, flexDirection: 'row', gap: 8, borderWidth: 1, borderColor: '#FECACA' },
  errorText: { flex: 1, color: COLORS.badgeRed, fontFamily: FONT.regular, fontSize: 12, lineHeight: 17 },
  payButton: { height: 54, borderRadius: 15, backgroundColor: COLORS.brand, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  disabled: { opacity: 0.65 },
  payButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: 'PlusJakartaSans-Bold',  },
  verifyButton: { height: 48, borderRadius: 24, borderWidth: 1, borderColor: COLORS.emeraldPrimary, alignItems: 'center', justifyContent: 'center' },
  verifyButtonText: { color: COLORS.emeraldPrimary, fontSize: 13, fontFamily: 'PlusJakartaSans-Bold',  },
}));
