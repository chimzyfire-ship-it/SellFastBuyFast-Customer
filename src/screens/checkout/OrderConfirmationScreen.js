import { sharedSandbox } from '../../services/checkoutService';
import { themedSheet, useTheme } from '../../theme/Theme';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

import { useNavigation } from '../../navigation/NavigationContext';

export default function OrderConfirmationScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { currentRoute, navigate, reset } = useNavigation();


  const orderId = currentRoute.params?.orderId;
  const order = currentRoute.params?.order;

  if (!order) return <SafeAreaView><Text>Order confirmation is unavailable.</Text></SafeAreaView>;
  const demo = order.apiStatus === 'demo';
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)} style={styles.successBadgeOuter}>
          <View style={styles.successBadgeInner}>
            <Ionicons name="checkmark" size={38} color="#FFFFFF" />
          </View>
        </Animated.View>

        <View style={styles.animatedContentWrapper}>
          <Text style={styles.titleText}>{sharedSandbox ? 'Test order confirmed' : demo ? 'Demo checkout complete' : 'Payment verified'}</Text>
          <Text style={styles.subtitleText}>
            {sharedSandbox || demo ? 'No payment was collected.' : `Your payment of ₦${order.totalAmount.toLocaleString()} has been verified.`}
          </Text>

          {/* Order Reference Box */}
          <View style={styles.orderRefBox}>
            <View style={styles.refTextCol}>
              <Text style={styles.refLabel}>ORDER REFERENCE ID</Text>
              <Text selectable style={styles.refValue}>{order?.orderNumber || orderId}</Text>
            </View>
          </View>

          {/* Delivery & Merchant Summary Card */}
          <View style={styles.card}>
            <View style={styles.cardRow}>
              <View style={styles.cardIconCircle}>
                <Ionicons name="storefront-outline" size={16} color={COLORS.emeraldPrimary} />
              </View>
              <View style={styles.cardRowText}>
                <Text style={styles.cardRowLabel}>Sold by</Text>
                <Text style={styles.cardRowValue}>{order?.merchantName}</Text>
              </View>
              {order?.merchantVerified && <View style={styles.verifiedBadge}>
                <Ionicons name="shield-checkmark" size={11} color={COLORS.emeraldPrimary} />
                <Text style={styles.verifiedBadgeText}>Verified</Text>
              </View>}
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.cardRow}>
              <View style={styles.cardIconCircle}>
                <Ionicons name="time-outline" size={16} color={COLORS.emeraldPrimary} />
              </View>
              <View style={styles.cardRowText}>
                <Text style={styles.cardRowLabel}>Estimated Door Delivery</Text>
                <Text style={styles.cardRowValue}>{order?.estimatedDelivery || 'Awaiting courier update'}</Text>
              </View>
            </View>

            <View style={styles.cardDivider} />

            <View style={styles.cardRow}>
              <View style={styles.cardIconCircle}>
                <Ionicons name="location-outline" size={16} color={COLORS.emeraldPrimary} />
              </View>
              <View style={styles.cardRowText}>
                <Text style={styles.cardRowLabel}>Delivery Destination</Text>
                <Text style={styles.cardRowValue}>
                  {[order?.shippingAddress?.recipient, order?.shippingAddress?.street].filter(Boolean).join(' · ')}
                </Text>
              </View>
            </View>
          </View>

          {/* Buyer Protection Notice */}
          <View style={styles.protectionBox}>
            <Ionicons name="shield-checkmark" size={16} color={COLORS.emeraldPrimary} />
            <Text style={styles.protectionText}>
              {demo ? 'This is a demo order. No parcel will be shipped.' : 'Find delivery updates, receipts and support in Profile under Orders.'}
            </Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionsColumn}>
            {!demo && <TouchableOpacity
              style={styles.trackBtn}
              activeOpacity={0.88}
              onPress={() => navigate('order-tracking', { orderId })}
            >
              <Ionicons name="compass-outline" size={18} color="#FFFFFF" />
              <Text style={styles.trackBtnText}>Track order</Text>
              <View style={styles.trackBtnIconBadge}>
                <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
              </View>
            </TouchableOpacity>}

            <TouchableOpacity
              style={demo ? styles.trackBtn : styles.detailBtn}
              activeOpacity={0.8}
              onPress={() => navigate('order-detail', { orderId })}
            >
              <Text style={demo ? styles.trackBtnText : styles.detailBtnText}>{demo ? 'View order summary' : 'View order & receipt'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.continueShoppingBtn}
              activeOpacity={0.7}
              onPress={() => reset('home')}
            >
              <Text style={styles.continueShoppingText}>Continue Shopping</Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  scrollContent: {
    padding: 22,
    alignItems: 'center',
    paddingTop: 32,
    paddingBottom: 60,
  },
  successBadgeOuter: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: COLORS.emeraldSubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    borderWidth: 2,
    borderColor: COLORS.successGreen,
    shadowColor: COLORS.successGreen,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  successBadgeInner: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.successGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  animatedContentWrapper: {
    width: '100%',
    alignItems: 'center',
  },
  titleText: {
    fontSize: 24,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    textAlign: 'center',
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  subtitleText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  highlightAmount: {
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: COLORS.emeraldPrimary,
  },
  orderRefBox: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    paddingVertical: 12,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginVertical: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  refTextCol: {
    flex: 1,
  },
  refLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 1,
    textTransform: 'uppercase',
  },
  refValue: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    marginTop: 2,
    letterSpacing: 0.5,
  },
  copyIconBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
    marginBottom: 14,
  },
  cardRow: {
    flexDirection: 'row',
    alignItems: 'center',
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
  cardRowText: {
    flex: 1,
  },
  cardRowLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
  },
  cardRowValue: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
    marginTop: 1,
  },
  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.warmSurface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  verifiedBadgeText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  cardDivider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 12,
  },
  protectionBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.warmSurface,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginBottom: 22,
    width: '100%',
  },
  protectionText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    lineHeight: 16,
  },
  actionsColumn: {
    width: '100%',
    gap: 10,
  },
  trackBtn: {
    backgroundColor: COLORS.brand,
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  trackBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  trackBtnIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.goldAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  detailBtn: {
    backgroundColor: COLORS.surface,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  detailBtnText: {
    color: COLORS.emeraldPrimary,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  continueShoppingBtn: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  continueShoppingText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-SemiBold',
  },
}));
