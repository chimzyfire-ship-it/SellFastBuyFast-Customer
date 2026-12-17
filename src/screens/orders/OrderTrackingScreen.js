import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useEffect, useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { getOrder } from '../../services/orderService';

export default function OrderTrackingScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { orders, showToast } = useApp();
  const { currentRoute, goBack, navigate } = useNavigation();

  const orderId = currentRoute.params?.orderId;
  const summary = orders.find((item) => item.id === orderId);
  const [order, setOrder] = useState(summary);

  useEffect(() => {
    let active = true;
    if (orderId) {
      void getOrder(orderId).then((detail) => {
        if (active) setOrder(detail);
      }).catch(() => {});
    }
    return () => { active = false; };
  }, [orderId]);

  const statusRank = {
    pending_payment: 0,
    payment_confirmed: 1,
    processing: 2,
    in_transit: 3,
    delivered: 4,
    completed: 5,
  };
  const currentRank = statusRank[order?.apiStatus] ?? -1;
  const statusTime = (status) => {
    const event = order?.statusEvents?.find((item) => item.toStatus === status);
    return event ? new Date(event.createdAt).toLocaleString() : '';
  };
  const STEPS = [
    { title: 'Order placed', sub: 'We received your order', status: 'pending_payment' },
    { title: 'Payment confirmed', sub: 'Your order is ready for the seller', status: 'payment_confirmed' },
    { title: 'Order accepted', sub: 'The seller is preparing your order', status: 'processing' },
    { title: 'Handed to courier', sub: order?.carrierName ? `Carrier: ${order.carrierName}` : 'Carrier details pending', status: 'in_transit' },
    { title: 'Delivered', sub: 'Delivery confirmed', status: 'delivered' },
  ].map((step) => ({
    ...step,
    done: currentRank >= statusRank[step.status],
    active: currentRank === statusRank[step.status],
    time: statusTime(step.status),
  }));

  const shareWaybill = async () => {
    try {
      await Share.share({ message: order.trackingNumber });
    } catch {
      showToast('Could not share the tracking number. You can select it to copy.');
    }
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

        <View style={styles.headerCenter}>
          <Text accessibilityRole="header" style={styles.headerTitle}>Track order</Text>
          <Text style={styles.headerSub}>{order?.trackingNumber ? `Waybill #${order.trackingNumber}` : 'Waybill pending'}</Text>
        </View>

        {order?.trackingNumber ? <TouchableOpacity accessibilityLabel="Share tracking number" accessibilityRole="button"
          style={styles.headerIconBtn}
          onPress={shareWaybill}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="share-outline" size={18} color={COLORS.emeraldPrimary} />
        </TouchableOpacity> : <View style={{ width: 44 }} />}
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Logistics Carrier Hero Card */}
        <View style={styles.carrierCard}>
          <View style={styles.carrierTopRow}>
            <View style={styles.carrierIconWrapper}>
              <Ionicons name="car-sport" size={20} color={COLORS.goldAccent} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.carrierKicker}>DELIVERY PARTNER</Text>
              <Text style={styles.carrierName}>{order?.carrierName || 'Carrier not assigned'}</Text>
              <Text selectable style={styles.waybillText}>{order?.trackingNumber ? `Waybill: ${order.trackingNumber}` : 'Tracking details will appear after dispatch.'}</Text>
            </View>
          </View>
        </View>

        {/* Shipment status */}
        <View style={styles.etaBanner}>
          <View style={styles.etaIconCircle}>
            <Ionicons name="time" size={18} color={COLORS.emeraldPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.etaTitle}>{order?.status || 'Shipment status'}</Text>
            <Text style={styles.etaSub}>{currentRank >= statusRank.delivered ? 'Delivery confirmed.' : order?.trackingNumber ? 'Use the waybill number to track your parcel with the courier.' : 'Check back here for dispatch updates.'}</Text>
          </View>
        </View>

        {/* Stepper Timeline Card */}
        <View style={styles.timelineCard}>
          <Text style={styles.timelineTitle}>Delivery progress</Text>

          <View style={styles.milestoneList}>
            {STEPS.map((step, idx) => {
              const isLast = idx === STEPS.length - 1;

              return (
                <View key={idx} style={styles.timelineRow}>
                  {/* Left Column: Node & Connector */}
                  <View style={styles.timelineCol}>
                    {step.active ? (
                      <View style={styles.activeNodeContainer}>
                        <View style={styles.activeNodeCore}>
                          <Ionicons name="navigate" size={11} color="#FFFFFF" />
                        </View>
                      </View>
                    ) : (
                      <View style={[styles.dot, step.done && styles.dotDone]}>
                        <Ionicons
                          name={step.done ? 'checkmark' : 'ellipse-outline'}
                          size={11}
                          color={step.done ? '#FFFFFF' : COLORS.textMuted}
                        />
                      </View>
                    )}

                    {!isLast && (
                      <View
                        style={[
                          styles.line,
                          step.done && styles.lineDone,
                        ]}
                      />
                    )}
                  </View>

                  {/* Right Column: Step Details */}
                  <View style={styles.stepContent}>
                    <View>
                      <Text
                        style={[
                          styles.stepTitle,
                          step.done && styles.stepTitleDone,
                          step.active && styles.stepTitleActive,
                        ]}
                      >
                        {step.title}
                      </Text>
                      {!!step.time && <Text
                        style={[
                          styles.stepTime,
                          step.active && styles.stepTimeActive,
                        ]}
                      >
                        {step.time}
                      </Text>}
                    </View>
                    <Text style={styles.stepSub}>{step.done ? step.sub : 'Pending'}</Text>
                  </View>
                </View>
              );
            })}
          </View>
        </View>

        {/* Need Help CTA Tile */}
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.helpCard}
          activeOpacity={0.8}
          onPress={() => navigate('create-ticket', { orderId: order?.id })}
        >
          <View style={styles.helpIconCircle}>
            <Ionicons name="chatbubble-ellipses-outline" size={20} color={COLORS.emeraldPrimary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.helpTitle}>Contact support</Text>
            <Text style={styles.helpSub}>Ask about your delivery.</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={COLORS.textSecondary} />
        </TouchableOpacity>
      </ScrollView>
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
  headerCenter: {
    flex: 1,
    alignItems: 'center',
  },
  headerTitle: UI.topTitle,
  headerSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 110,
    gap: 14,
  },
  carrierCard: {
    backgroundColor: COLORS.brand,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#185040',
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  carrierTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  carrierIconWrapper: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  carrierKicker: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldLight,
    letterSpacing: 0.8,
  },
  carrierName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontFamily: 'PlusJakartaSans-Bold',

    marginTop: 2,
  },
  waybillText: {
    color: 'rgba(255, 255, 255, 0.8)',
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    marginTop: 2,
  },
  etaBanner: {
    backgroundColor: COLORS.warmSurface,
    borderRadius: 18,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  etaIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  etaTitle: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  etaSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  timelineCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  timelineTitle: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 18,
  },
  milestoneList: {
    gap: 0,
  },
  timelineRow: {
    flexDirection: 'row',
    gap: 14,
    minHeight: 60,
  },
  timelineCol: {
    alignItems: 'center',
    width: 26,
  },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  dotDone: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.emeraldPrimary,
  },
  activeNodeContainer: {
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },

  activeNodeCore: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.successGreen,
    alignItems: 'center',
    justifyContent: 'center',
  },
  line: {
    width: 2,
    flex: 1,
    backgroundColor: COLORS.borderLight,
    marginVertical: 3,
  },
  lineDone: {
    backgroundColor: COLORS.brand,
  },
  stepContent: {
    flex: 1,
    paddingBottom: 14,
  },
  stepTitle: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: COLORS.textSecondary,
  },
  stepTitleDone: {
    color: COLORS.textPrimary,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
  stepTitleActive: {
    color: COLORS.emeraldPrimary,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
  },
  stepTime: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textMuted,
  },
  stepTimeActive: {
    color: COLORS.successGreen,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
  stepSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  helpCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  helpIconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  helpTitle: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  helpSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
}));
