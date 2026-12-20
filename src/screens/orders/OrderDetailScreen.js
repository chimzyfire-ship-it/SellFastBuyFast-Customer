import { themedSheet, useTheme } from '../../theme/Theme';
import { feedbackLabels } from '../../services/feedback';
import React, { useEffect, useState } from 'react';
import { getOrder, ratePurchase } from '../../services/orderService';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

function PurchaseRating({ orderId, item }) {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { refreshOrders } = useApp();
  const [feedback, setFeedback] = useState(item.myFeedback || null);
  const [savedFeedback, setSavedFeedback] = useState(item.myFeedback || null);
  const [saved, setSaved] = useState(item.myRating);
  const [selected, setSelected] = useState(item.myRating);
  const [status, setStatus] = useState('');
  const busy = status === 'Saving…';
  async function submit() {
    if (!selected || busy) return;
    setStatus('Saving…');
    try {
      const result = await ratePurchase(orderId, item.lineId, selected, feedback);
      setSaved(result.stars);
      setSavedFeedback(feedback);
      setStatus('Rating saved');
      void refreshOrders().catch(() => {});
    } catch {
      setStatus('Could not save. Try again.');
    }
  }
  return (
    <View>
      <Text style={styles.itemName}>{saved ? 'Your rating' : 'Rate this product'}</Text>
      <View style={styles.starRow}>
        {[1, 2, 3, 4, 5].map(n => (
          <TouchableOpacity key={n} accessibilityRole="button" accessibilityLabel={`${item.name}, ${n} out of 5`}
            accessibilityState={{ selected: n === selected, disabled: busy }} style={styles.ratingTarget}
            disabled={busy} onPress={() => { setSelected(n); setStatus(''); }}>
            <Ionicons name={n <= selected ? 'star' : 'star-outline'} size={22} color={COLORS.emeraldPrimary} />
          </TouchableOpacity>
        ))}
      </View>
      {!!selected && <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>
        {Object.entries(feedbackLabels).map(([value,label]) => <TouchableOpacity key={value}
          accessibilityRole="button" accessibilityState={{selected:feedback === value}} disabled={busy}
          style={[UI.surface,{paddingHorizontal:12,minHeight:44,justifyContent:'center'},feedback === value && {backgroundColor:COLORS.emeraldSubtle,borderColor:COLORS.emeraldPrimary}]}
          onPress={() => {setFeedback(feedback === value ? null : value); setStatus('');}}>
          <Text style={UI.label}>{label}</Text>
        </TouchableOpacity>)}
      </View>}
      {!!status && <Text accessibilityLiveRegion="polite" style={styles.itemVariant}>{status}</Text>}
      {!!selected && (selected !== saved || feedback !== savedFeedback) && <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={submit} style={styles.ratingTarget}>
        <Text style={styles.invoiceActionText}>Save {selected}/5 rating</Text>
      </TouchableOpacity>}
    </View>
  );
}

export default function OrderDetailScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { orders, returnRequests } = useApp();
  const { currentRoute, goBack, navigate, openModal } = useNavigation();

  const orderId = currentRoute.params?.orderId;
  const summary = orders.find(item => item.id === orderId);
  const [detail, setDetail] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!orderId || summary?.apiStatus === 'demo') return;
    let active = true;
    setFailed(false);
    getOrder(orderId).then(result => { if (active) setDetail(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [orderId, summary, attempt]);
  const order = detail?.id === orderId ? detail : summary;
  if (!order) return (
    <SafeAreaView style={styles.container}><View style={styles.card}>
      <Text style={styles.cardSectionTitle}>{orderId && !failed ? 'Opening order…' : 'Order details are unavailable.'}</Text>
      {failed && <TouchableOpacity accessibilityRole="button" onPress={() => setAttempt(n => n + 1)}>
        <Text style={styles.invoiceActionText}>Retry</Text>
      </TouchableOpacity>}
      <TouchableOpacity accessibilityRole="button" onPress={goBack}>
        <Text style={styles.invoiceActionText}>My orders</Text>
      </TouchableOpacity>
    </View></SafeAreaView>
  );
  const existingReturn = returnRequests.find(request => request.orderId === orderId);
  const canReturn = order.apiStatus === 'delivered' && (!order.returnWindowEndsAt || Date.parse(order.returnWindowEndsAt) > Date.now());
  const demo = order.apiStatus === 'demo';
  const canCancel = ['pending_payment', 'payment_confirmed'].includes(order.apiStatus);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Delivered':
        return { bg: COLORS.emeraldSubtle, color: COLORS.successGreen, icon: 'checkmark-circle' };
      case 'Shipped':
      case 'Out for Delivery':
        return { bg: COLORS.emeraldSubtle, color: COLORS.emeraldPrimary, icon: 'car-outline' };
      case 'Cancelled':
      case 'Returned':
        return { bg: COLORS.warningSurface, color: COLORS.badgeRed, icon: 'close-circle' };
      default:
        return { bg: COLORS.warmSurface, color: COLORS.goldDark, icon: 'time-outline' };
    }
  };

  const statusStyle = getStatusBadge(order.status);
  const items = order.items || [];
  const subtotal = order.subtotalMinor / 100;
  const deliveryFee = order.deliveryFee ?? 0;
  const totalAmount = order.totalAmount;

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

        <Text accessibilityRole="header" style={styles.headerTitle}>Order Details</Text>

        <TouchableOpacity accessibilityLabel="View receipt" accessibilityRole="button"
          style={styles.headerIconBtn}
          onPress={() => openModal('invoice-viewer', { order })}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="document-text-outline" size={20} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Order Status Hero Card */}
        <View style={styles.statusCard}>
          <View style={styles.statusTopRow}>
            <View style={{flex:1,marginRight:6}}>
              <Text style={styles.orderRefKicker}>ORDER REFERENCE</Text>
              <Text style={styles.orderIdText}>{order.orderNumber || order.id}</Text>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
              <Ionicons name={statusStyle.icon} size={12} color={statusStyle.color} />
              <Text style={[styles.statusBadgeText, { color: statusStyle.color }]}>
                {demo ? 'Demo' : order.status}
              </Text>
            </View>
          </View>

          <View style={styles.deliveryEtaRow}>
            <Ionicons name="calendar-outline" size={15} color={COLORS.textSecondary} />
            {demo ? <Text style={styles.deliveryEtaText}>Demo order. No parcel will be shipped.</Text> : <Text style={styles.deliveryEtaText}>
              Estimated Delivery:{' '}
              <Text style={styles.deliveryEtaBold}>{order.estimatedDelivery || 'Awaiting courier update'}</Text>
            </Text>}
          </View>

          {/* Quick Tracking Button */}
          {!demo && <TouchableOpacity
            style={styles.trackBtn}
            activeOpacity={0.88}
            onPress={() => navigate('order-tracking', { orderId: order.id })}
          >
            <Ionicons name="compass-outline" size={18} color="#FFFFFF" />
            <Text style={styles.trackBtnText}>Track order</Text>
            <View style={styles.btnIconBadge}>
              <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
            </View>
          </TouchableOpacity>}
        </View>

        {/* Merchant & Tax Receipt Card */}
        <View style={styles.merchantCard}>
          <View style={styles.merchantHeader}>
            <View style={styles.merchantIconWrap}>
              <Ionicons name="storefront-outline" size={16} color={COLORS.emeraldPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.merchantKicker}>SOLD BY</Text>
              <Text style={styles.merchantName}>{order.merchantName}</Text>
            </View>
            {order?.merchantVerified && <View style={styles.verifiedTag}>
              <Ionicons name="shield-checkmark" size={11} color={COLORS.emeraldPrimary} />
              <Text style={styles.verifiedTagText}>Verified</Text>
            </View>}
          </View>

          <TouchableOpacity
            style={styles.invoiceActionRow}
            activeOpacity={0.75}
            onPress={() => openModal('invoice-viewer', { order })}
          >
            <Ionicons name="receipt-outline" size={17} color={COLORS.goldAccent} />
            <Text style={styles.invoiceActionText}>{order.paymentReference ? 'View payment receipt' : 'View order summary'}</Text>
            <Ionicons name="chevron-forward" size={15} color={COLORS.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Ordered Items List */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>
            Ordered Items ({items.length})
          </Text>

          <View style={styles.itemsList}>
            {items.map((item, idx) => {
                const productName = item.product?.name || item.name;
                const productImage = item.product?.image || item.image;
                const priceFormatted = item.product?.formattedPrice || `₦ ${item.price.toLocaleString()}`;
                const variantText = item.variant || item.size;

                return (
                  <View key={item.lineId || idx}>
                  <View style={styles.itemRow}>
                    <View style={styles.itemThumbWrap}>
                      {productImage && <Image source={{ uri: productImage }} style={styles.itemThumb} resizeMode="cover" />}
                    </View>

                    <View style={styles.itemDetailsCol}>
                      <Text style={styles.itemName} numberOfLines={2}>
                        {productName}
                      </Text>
                      {variantText && !/^(default|standard)$/i.test(variantText) && <Text style={styles.itemVariant}>{variantText}</Text>}
                      <View style={styles.priceQtyRow}>
                        <Text style={styles.itemPrice}>{priceFormatted}</Text>
                        <View style={styles.qtyBadge}>
                          <Text style={styles.qtyBadgeText}>Qty: {item.quantity || 1}</Text>
                        </View>
                      </View>
                    </View>
                  </View>
                  {item.canRate && item.lineId && items.findIndex(row => row.productId === item.productId) === idx &&
                    <PurchaseRating orderId={order.id} item={item} />}
                  </View>
                );
            })}
          </View>
        </View>

        {/* Order Price Breakdown */}
        <View style={styles.card}>
          <Text style={styles.cardSectionTitle}>Order Total</Text>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Items Subtotal</Text>
            <Text style={styles.priceVal}>₦ {subtotal.toLocaleString()}</Text>
          </View>

          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Delivery</Text>
            <Text style={styles.priceVal}>₦ {deliveryFee.toLocaleString()}</Text>
          </View>

          <View style={styles.divider} />

          <View style={styles.totalRow}>
            <Text style={styles.totalLabel}>Total (NGN)</Text>
            <Text style={styles.totalVal}>₦ {totalAmount.toLocaleString()}</Text>
          </View>

          {order.includedVatMinor != null && <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>VAT included in total</Text>
            <Text style={styles.priceVal}>₦ {(order.includedVatMinor / 100).toLocaleString()}</Text>
          </View>}
        </View>

        {/* Actions Grid (Request Return & Support Ticket) */}
        <View style={styles.actionsGrid}>
          {(existingReturn || canReturn) && <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.8}
            onPress={() => existingReturn ? navigate('return-status', { orderId, returnId: existingReturn.id }) : navigate('return-request', { orderId })}
          >
            <View style={styles.actionIconCircle}>
              <Ionicons name="return-up-back-outline" size={20} color={COLORS.emeraldPrimary} />
            </View>
            <Text style={styles.actionCardTitle}>{existingReturn ? 'View return' : 'Request return'}</Text>
            <Text style={styles.actionCardSub}>{order.returnWindowEndsAt ? `Return window closes ${new Date(order.returnWindowEndsAt).toLocaleDateString()} ` : 'View request details'}</Text>
          </TouchableOpacity>}
          {order.refund && <TouchableOpacity style={styles.actionCard} accessibilityRole="button" onPress={() => navigate('refund-status',{orderId})}>
            <Text style={styles.actionCardTitle}>Refund status</Text>
            <Text style={styles.actionCardSub}>Check the amount and latest update</Text>
          </TouchableOpacity>}
          {canCancel && <TouchableOpacity style={styles.actionCard} accessibilityRole="button" onPress={() => navigate('order-cancel', { orderId })}>
            <Text style={styles.actionCardTitle}>Cancel order</Text>
            <Text style={styles.actionCardSub}>Available before merchant acceptance</Text>
          </TouchableOpacity>}
          <TouchableOpacity
            style={styles.actionCard}
            activeOpacity={0.8}
            onPress={() => navigate('create-ticket', { orderId: order.id })}
          >
            <View style={styles.actionIconCircle}>
              <Ionicons name="chatbubbles-outline" size={20} color={COLORS.emeraldPrimary} />
            </View>
            <Text style={styles.actionCardTitle}>Support Ticket</Text>
            <Text style={styles.actionCardSub}>Contact support about this order</Text>
          </TouchableOpacity>
        </View>

        {['processing', 'in_transit', 'delivered'].includes(order.apiStatus) && (
          <TouchableOpacity
            style={styles.disputeCard}
            activeOpacity={0.8}
            onPress={() => navigate('create-dispute', { orderId: order.id })}
            accessibilityRole="button"
          >
            <View style={styles.actionIconCircle}>
              <Ionicons name="alert-circle-outline" size={20} color={COLORS.emeraldPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.actionCardTitle}>Open a Marketplace Dispute</Text>
              <Text style={[styles.actionCardSub, { textAlign: 'left' }]}>Use this for an unresolved fulfilment or item issue.</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color={COLORS.textSecondary} />
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  starRow: { flexDirection: 'row', flexWrap: 'wrap' },
  ratingTarget: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center' },
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: UI.topBar,
  headerIconBtn: UI.iconButton,
  headerTitle: UI.topTitle,
  scrollContent: {
    padding: 18,
    paddingBottom: 110,
    gap: 14,
  },
  statusCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  statusTopRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  orderRefKicker: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 1,
  },
  orderIdText: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  statusBadgeText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  deliveryEtaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 16,
  },
  deliveryEtaText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  deliveryEtaBold: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.emeraldPrimary,
  },
  trackBtn: {
    backgroundColor: COLORS.brand,
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  trackBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  btnIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: COLORS.goldAccent,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  merchantCard: {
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
  merchantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  merchantIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(15, 56, 44, 0.08)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  merchantKicker: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 0.8,
  },
  merchantName: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    marginTop: 1,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: COLORS.warmSurface,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  verifiedTagText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  invoiceActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingTop: 12,
  },
  invoiceActionText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    flex: 1,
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
  cardSectionTitle: {
    fontSize: 14.5,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    marginBottom: 12,
  },
  itemsList: {
    gap: 12,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  itemThumbWrap: {
    width: 60,
    height: 60,
    borderRadius: 14,
    backgroundColor: COLORS.cardBg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemThumb: {
    width: '100%',
    height: '100%',
  },
  itemDetailsCol: {
    flex: 1,
    justifyContent: 'center',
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
  priceQtyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  itemPrice: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
  },
  qtyBadge: {
    backgroundColor: COLORS.cardBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  qtyBadgeText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textSecondary,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  priceLabel: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  priceVal: {
    fontSize: 13,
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
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  totalVal: {
    fontSize: 16.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
  },
  escrowNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: COLORS.warmSurface,
    padding: 10,
    borderRadius: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  escrowNoticeText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    flex: 1,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  disputeCard: {
    minHeight: 76,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  actionIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionCardTitle: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  actionCardSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
    textAlign: 'center',
  },
}));
