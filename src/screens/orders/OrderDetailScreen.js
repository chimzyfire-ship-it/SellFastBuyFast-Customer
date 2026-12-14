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
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

function PurchaseRating({ orderId, item }) {
  const { refreshOrders } = useApp();
  const [saved, setSaved] = useState(item.myRating);
  const [selected, setSelected] = useState(item.myRating);
  const [status, setStatus] = useState('');
  const busy = status === 'Saving…';
  async function submit() {
    if (!selected || busy) return;
    setStatus('Saving…');
    try {
      const result = await ratePurchase(orderId, item.lineId, selected);
      setSaved(result.stars);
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
      {!!status && <Text accessibilityLiveRegion="polite" style={styles.itemVariant}>{status}</Text>}
      {!!selected && selected !== saved && <TouchableOpacity accessibilityRole="button" disabled={busy} onPress={submit} style={styles.ratingTarget}>
        <Text style={styles.invoiceActionText}>Save {selected}/5 rating</Text>
      </TouchableOpacity>}
    </View>
  );
}

export default function OrderDetailScreen() {
  const { orders, returnRequests } = useApp();
  const { currentRoute, goBack, navigate, openModal } = useNavigation();

  const orderId = currentRoute.params?.orderId;
  const summary = orders.find(item => item.id === orderId);
  const [detail, setDetail] = useState(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (!orderId || summary) return;
    let active = true;
    setFailed(false);
    getOrder(orderId).then(result => { if (active) setDetail(result); })
      .catch(() => { if (active) setFailed(true); });
    return () => { active = false; };
  }, [orderId, summary, attempt]);
  const order = summary || (detail?.id === orderId ? detail : null);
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
  const canCancel = ['pending_payment', 'payment_confirmed'].includes(order.apiStatus);

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Delivered':
        return { bg: '#EAF6EC', color: '#157347', icon: 'checkmark-circle' };
      case 'Shipped':
      case 'Out for Delivery':
        return { bg: '#EBF4F6', color: '#0F382C', icon: 'car-outline' };
      case 'Cancelled':
      case 'Returned':
        return { bg: '#FDF2F2', color: COLORS.badgeRed, icon: 'close-circle' };
      default:
        return { bg: '#FAF4E8', color: '#B58105', icon: 'time-outline' };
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

        <Text style={styles.headerTitle}>Order Details</Text>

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
            <View>
              <Text style={styles.orderRefKicker}>ORDER REFERENCE</Text>
              <Text style={styles.orderIdText}>{order.orderNumber || order.id}</Text>
            </View>

            <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
              <Ionicons name={statusStyle.icon} size={12} color={statusStyle.color} />
              <Text style={[styles.statusBadgeText, { color: statusStyle.color }]}>
                {order.status}
              </Text>
            </View>
          </View>

          <View style={styles.deliveryEtaRow}>
            <Ionicons name="calendar-outline" size={15} color="#7E827A" />
            <Text style={styles.deliveryEtaText}>
              Estimated Delivery:{' '}
              <Text style={styles.deliveryEtaBold}>{order.estimatedDelivery || 'Awaiting courier update'}</Text>
            </Text>
          </View>

          {/* Quick Tracking Button */}
          <TouchableOpacity
            style={styles.trackBtn}
            activeOpacity={0.88}
            onPress={() => navigate('order-tracking', { orderId: order.id })}
          >
            <Ionicons name="compass-outline" size={18} color="#FFFFFF" />
            <Text style={styles.trackBtnText}>Live Logistics Tracking</Text>
            <View style={styles.btnIconBadge}>
              <Ionicons name="arrow-forward" size={13} color="#0F382C" />
            </View>
          </TouchableOpacity>
        </View>

        {/* Merchant & Tax Receipt Card */}
        <View style={styles.merchantCard}>
          <View style={styles.merchantHeader}>
            <View style={styles.merchantIconWrap}>
              <Ionicons name="storefront-outline" size={16} color={COLORS.emeraldPrimary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.merchantKicker}>FULFILLING MERCHANT</Text>
              <Text style={styles.merchantName}>{order.merchantName}</Text>
            </View>
            <View style={styles.verifiedTag}>
              <Ionicons name="shield-checkmark" size={11} color="#0F382C" />
              <Text style={styles.verifiedTagText}>Verified</Text>
            </View>
          </View>

          <TouchableOpacity
            style={styles.invoiceActionRow}
            activeOpacity={0.75}
            onPress={() => openModal('invoice-viewer', { order })}
          >
            <Ionicons name="receipt-outline" size={17} color="#C69B56" />
            <Text style={styles.invoiceActionText}>{order.paymentReference ? 'View payment receipt' : 'View order summary'}</Text>
            <Ionicons name="chevron-forward" size={15} color="#7E827A" />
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
                      {variantText && <Text style={styles.itemVariant}>{variantText}</Text>}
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
            <Text style={styles.priceLabel}>Logistics Delivery Fee</Text>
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
              <Ionicons name="return-up-back-outline" size={20} color="#0F382C" />
            </View>
            <Text style={styles.actionCardTitle}>{existingReturn ? 'View return' : 'Request return'}</Text>
            <Text style={styles.actionCardSub}>{order.returnWindowEndsAt ? `Return window closes ${new Date(order.returnWindowEndsAt).toLocaleDateString()} ` : 'View request details'}</Text>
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
              <Ionicons name="chatbubbles-outline" size={20} color="#0F382C" />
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
              <Ionicons name="alert-circle-outline" size={20} color="#0F382C" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.actionCardTitle}>Open a Marketplace Dispute</Text>
              <Text style={[styles.actionCardSub, { textAlign: 'left' }]}>Use this for an unresolved fulfilment or item issue.</Text>
            </View>
            <Ionicons name="chevron-forward" size={17} color="#7E827A" />
          </TouchableOpacity>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  starRow: { flexDirection: 'row', flexWrap: 'wrap' },
  ratingTarget: { minHeight: 48, minWidth: 48, justifyContent: 'center', alignItems: 'center' },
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
  scrollContent: {
    padding: 18,
    paddingBottom: 110,
    gap: 14,
  },
  statusCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECE8E1',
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
    fontSize: 10,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#C69B56',
    letterSpacing: 1,
  },
  orderIdText: {
    fontSize: 16,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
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
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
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
    color: '#5C6057',
  },
  deliveryEtaBold: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
  },
  trackBtn: {
    backgroundColor: '#0F382C',
    height: 48,
    borderRadius: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    shadowColor: '#0F382C',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  trackBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
  },
  btnIconBadge: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: '#C69B56',
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: 4,
  },
  merchantCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECE8E1',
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
    borderBottomColor: '#F0ECE4',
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
    fontSize: 9.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#C69B56',
    letterSpacing: 0.8,
  },
  merchantName: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
    marginTop: 1,
  },
  verifiedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: '#FAF7F0',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#ECE8E1',
  },
  verifiedTagText: {
    fontSize: 10,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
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
    fontWeight: '700',
    color: '#0F382C',
    flex: 1,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECE8E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  cardSectionTitle: {
    fontSize: 14.5,
    fontFamily: 'PlayfairDisplay-Bold',
    fontWeight: '700',
    color: '#0F382C',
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
    backgroundColor: '#F5F3ED',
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
    fontWeight: '700',
    color: '#1A1D1A',
    lineHeight: 18,
  },
  itemVariant: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Regular',
    color: '#7E827A',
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
    fontWeight: '800',
    color: '#0F382C',
  },
  qtyBadge: {
    backgroundColor: '#F5F3ED',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  qtyBadgeText: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#5C6057',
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
    color: '#5C6057',
  },
  priceVal: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#1A1D1A',
  },
  divider: {
    height: 1,
    backgroundColor: '#ECE8E1',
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
    fontWeight: '700',
    color: '#0F382C',
  },
  totalVal: {
    fontSize: 16.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    fontWeight: '800',
    color: '#0F382C',
  },
  escrowNoticeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FAF7F0',
    padding: 10,
    borderRadius: 12,
    marginTop: 12,
    borderWidth: 1,
    borderColor: '#ECE8E1',
  },
  escrowNoticeText: {
    fontSize: 11,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#5C6057',
    flex: 1,
  },
  actionsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  actionCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#ECE8E1',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  disputeCard: {
    minHeight: 76,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: '#ECE8E1',
  },
  actionIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F5F3ED',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  actionCardTitle: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: '#0F382C',
  },
  actionCardSub: {
    fontSize: 10.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: '#7E827A',
    marginTop: 2,
    textAlign: 'center',
  },
});
