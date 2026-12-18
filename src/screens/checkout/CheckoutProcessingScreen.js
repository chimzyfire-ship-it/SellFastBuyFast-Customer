import { sharedSandbox } from '../../services/checkoutService';
import { themedSheet, useTheme } from '../../theme/Theme';
import { FONT } from '../../theme/colors';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ImageBackground, SafeAreaView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { verifyPayment } from '../../services/checkoutService';
import { getOrder } from '../../services/orderService';

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default function CheckoutProcessingScreen() {
  const { currentRoute } = useNavigation();
  return currentRoute.params?.demo ? <DemoCheckoutProcessing /> : <LiveCheckoutProcessing />;
}

function DemoCheckoutProcessing() {
  const { COLORS } = useTheme();
  const demoStyles = useDemoStyles();
  const { addDemoOrder, clearCart } = useApp();
  const { currentRoute, reset } = useNavigation();
  const { paymentRef, orderId, order } = currentRoute.params || {};
  const statusText = 'Preparing your demo order…';
  useEffect(() => {
    const complete = setTimeout(() => {
      addDemoOrder(order);
      clearCart();
      reset('checkout-confirmation', { orderId, order });
    }, 150);
    return () => clearTimeout(complete);
  }, [orderId, paymentRef]);

  return (
    <ImageBackground source={require('../../../assets/auth-bg.jpg')} style={demoStyles.background} resizeMode="cover">
      <SafeAreaView style={demoStyles.container}>
        <View style={demoStyles.content}>
          <View style={demoStyles.pulseArea}>
            <View style={demoStyles.shield}>
              <Ionicons name="shield-checkmark" size={38} color={COLORS.goldAccent} />
            </View>
          </View>
          <Text style={demoStyles.title}>Preparing your order</Text>
          <Text style={demoStyles.status}>{statusText}</Text>
          <View style={demoStyles.referenceCard}>
            <Ionicons name="receipt-outline" size={17} color={COLORS.goldAccent} />
            <View>
              <Text style={demoStyles.referenceLabel}>DEMO PAYMENT REFERENCE</Text>
              <Text style={demoStyles.referenceValue}>{paymentRef}</Text>
            </View>
          </View>
          <Text style={demoStyles.notice}>Demo mode only — no payment is collected or order is submitted.</Text>
        </View>
      </SafeAreaView>
    </ImageBackground>
  );
}

function LiveCheckoutProcessing() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { clearCart, refreshOrders } = useApp();
  const { currentRoute, reset } = useNavigation();
  const { paymentRef, orderId } = currentRoute.params || {};
  const [statusText, setStatusText] = useState(sharedSandbox ? 'Confirming test order…' : 'Confirming payment with Paystack...');

  useEffect(() => {
    let cancelled = false;
    const run = async () => {
      if (!paymentRef || !orderId) {
        reset('checkout-failed', { reason: 'Payment reference is missing.' });
        return;
      }

      for (let attempt = 0; attempt < 20 && !cancelled; attempt += 1) {
        try {
          const result = await verifyPayment(paymentRef);
          if (cancelled) return;
          if (result.status === 'payment_confirmed') {
            setStatusText('Payment verified. Preparing your order...');
            const order = await getOrder(orderId);
            if (cancelled) return;
            clearCart();
            await refreshOrders();
            if (!cancelled) reset('checkout-confirmation', { orderId, order });
            return;
          }
          if (result.status === 'cancelled') {
            reset('checkout-failed', { reason: 'The stock reservation expired. Any captured payment has been queued for refund.' });
            return;
          }
          if (result.status === 'failed' || result.status === 'abandoned') {
            reset('checkout-failed', { reason: 'Paystack did not complete this payment.' });
            return;
          }
          setStatusText('Payment is still pending. Checking again...');
        } catch (err) {
          if (!cancelled) setStatusText(err.message || 'Unable to confirm payment. Retrying...');
        }
        await wait(3_000);
      }

      if (!cancelled) {
        reset('checkout-failed', {
          reason: 'Payment confirmation is taking longer than expected. Check My Orders for an update before trying another payment.',
          pending: true,
        });
      }
    };
    void run();
    return () => { cancelled = true; };
  }, [paymentRef, orderId]);

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.iconWrap}>
          <ActivityIndicator size="large" color={COLORS.goldAccent} />
        </View>
        <Text style={styles.title}>Confirming payment</Text>
        <Text accessibilityLiveRegion="polite" role="status" style={styles.status}>{statusText}</Text>
        <View style={styles.referenceCard}>
          <Ionicons name="receipt-outline" size={17} color={COLORS.goldAccent} />
          <View style={styles.referenceCopy}>
            <Text style={styles.referenceLabel}>PAYSTACK REFERENCE</Text>
            <Text style={styles.referenceValue}>{paymentRef}</Text>
          </View>
        </View>
        <Text style={styles.notice}>Keep this screen open while we check your payment.</Text>
      </View>
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.emeraldDark },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 26 },
  iconWrap: { width: 92, height: 92, borderRadius: 46, backgroundColor: COLORS.brand, borderWidth: 1, borderColor: COLORS.goldAccent, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  title: { color: '#FFFFFF', fontSize: 25, fontFamily: 'PlayfairDisplay-Bold',  textAlign: 'center' },
  status: { color: 'rgba(255,255,255,0.78)', fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 9, minHeight: 40 },
  referenceCard: { width: '100%', backgroundColor: COLORS.brand, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(198,155,86,0.35)', padding: 16, flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 24 },
  referenceCopy: { flex: 1 },
  referenceLabel: { color: COLORS.goldLight, fontSize: 12, letterSpacing: 1, fontFamily: 'PlusJakartaSans-ExtraBold' },
  referenceValue: { color: '#FFFFFF', fontSize: 12, fontFamily: 'PlusJakartaSans-Bold', marginTop: 3 },
  notice: { color: COLORS.borderLight, fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, textAlign: 'center', marginTop: 18 },
}));

const useDemoStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  background: { flex: 1, width: '100%', height: '100%', backgroundColor: COLORS.emeraldDark },
  container: { flex: 1, backgroundColor: 'rgba(7,26,20,0.82)' },
  content: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 26 },
  pulseArea: { width: 140, height: 140, alignItems: 'center', justifyContent: 'center', marginBottom: 32 },
  shield: { width: 84, height: 84, borderRadius: 42, backgroundColor: COLORS.brand, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: COLORS.goldAccent, elevation: 8 },
  title: { color: '#FFFFFF', fontSize: 25, fontFamily: 'PlayfairDisplay-Bold',  textAlign: 'center' },
  status: { color: 'rgba(255,255,255,0.88)', fontFamily: FONT.regular, fontSize: 13, lineHeight: 19, textAlign: 'center', marginTop: 9, minHeight: 40 },
  referenceCard: { width: '100%', backgroundColor: COLORS.brand, borderRadius: 18, borderWidth: 1, borderColor: 'rgba(198,155,86,0.35)', padding: 16, flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 24 },
  referenceLabel: { color: COLORS.goldLight, fontSize: 12, letterSpacing: 1, fontFamily: 'PlusJakartaSans-ExtraBold' },
  referenceValue: { color: '#FFFFFF', fontSize: 12, fontFamily: 'PlusJakartaSans-Bold', marginTop: 3 },
  notice: { color: 'rgba(255,255,255,0.65)', fontFamily: FONT.regular, fontSize: 12, lineHeight: 16, textAlign: 'center', marginTop: 18 },
}));
