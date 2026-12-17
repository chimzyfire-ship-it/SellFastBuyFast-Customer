import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useEffect, useRef, useState } from 'react';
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

const PRODUCT_ARCH_IMAGES = {
  p1: require('../../../assets/product-smartwatch-arch.jpg'),
  p2: require('../../../assets/product-sneakers-arch.jpg'),
  p3: require('../../../assets/product-perfume-arch.jpg'),
  p4: require('../../../assets/product-handbag-arch.jpg'),
};

export default function OrdersListScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { orders } = useApp();
  const { navigate, goBack, currentRoute, updateCurrentParams } = useNavigation();

  const [activeTab, setActiveTab] = useState(currentRoute.params?.ordersTab || 'all');
  const scrollRef = useRef(null);
  const scrollOffset = useRef(currentRoute.params?.ordersScrollY || 0);
  const restoreScrollY = useRef(currentRoute.params?.ordersScrollY || 0);
  useEffect(() => {
    if (!restoreScrollY.current) return undefined;
    const frame = requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: restoreScrollY.current, animated: false }));
    restoreScrollY.current = 0;
    return () => cancelAnimationFrame(frame);
  }, []);

  const openOrder = item => {
    updateCurrentParams({ ordersTab: activeTab, ordersScrollY: scrollOffset.current });
    navigate('order-detail', { orderId: item.id, order: item });
  };

  const filteredOrders = orders.filter((o) => {
    if (o.apiStatus === 'demo') return activeTab === 'all';
    if (activeTab === 'active') return ['Placed', 'Accepted', 'Shipped', 'Out for Delivery'].includes(o.status);
    if (activeTab === 'completed') return ['Delivered', 'Returned', 'Cancelled'].includes(o.status);
    return true;
  });

  const getStatusBadge = (status) => {
    switch (status) {
      case 'Delivered':
        return {
          bg: COLORS.emeraldSubtle,
          color: COLORS.successGreen,
          icon: 'checkmark-circle',
        };
      case 'Shipped':
      case 'Out for Delivery':
        return {
          bg: COLORS.emeraldSubtle,
          color: COLORS.emeraldPrimary,
          icon: 'car-outline',
        };
      case 'Cancelled':
        return {
          bg: COLORS.warningSurface,
          color: COLORS.badgeRed,
          icon: 'close-circle',
        };
      default:
        return {
          bg: COLORS.warmSurface,
          color: COLORS.goldDark,
          icon: 'time-outline',
        };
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

        <Text accessibilityRole="header" style={styles.headerTitle}>My Orders</Text>

        <View style={{ width: 44 }} />
      </View>

      {/* Modern Segmented Navigation Tabs */}
      <View style={styles.tabsContainer}>
        {[
          { id: 'all', label: 'All Orders' },
          { id: 'active', label: 'In Progress' },
          { id: 'completed', label: 'Past Orders' },
        ].map((t) => {
          const isActive = activeTab === t.id;
          return (
            <TouchableOpacity
              key={t.id}
              style={[styles.tabBtn, isActive && styles.tabBtnActive]}
              onPress={() => {
                setActiveTab(t.id);
                scrollOffset.current = 0;
                updateCurrentParams({ ordersTab: t.id, ordersScrollY: 0 });
                scrollRef.current?.scrollTo({ y: 0, animated: true });
              }}
              activeOpacity={0.8}
            >
              <Text style={[styles.tabText, isActive && styles.tabTextActive]}>
                {t.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={styles.scrollContent}
        onScroll={event => { scrollOffset.current = event.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        {filteredOrders.map((item) => {
          const statusStyle = getStatusBadge(item.status);
          const firstItem = item.items?.[0];
          const firstProduct = firstItem?.product || firstItem;
          const imageSrc = firstProduct?.id && PRODUCT_ARCH_IMAGES[firstProduct.id]
            ? PRODUCT_ARCH_IMAGES[firstProduct.id]
            : firstProduct?.image
            ? { uri: firstProduct.image }
            : null;

          return (
            <TouchableOpacity
              key={item.id}
              style={styles.orderCard}
              activeOpacity={0.88}
              onPress={() => openOrder(item)}
            >
              {/* Card Header: Merchant & Status */}
              <View style={styles.cardHeader}>
                <View style={styles.merchantRow}>
                  <Ionicons name="storefront-outline" size={15} color={COLORS.emeraldPrimary} />
                  <Text style={styles.merchantName}>{item.merchantName}</Text>
                </View>

                <View style={[styles.statusBadge, { backgroundColor: statusStyle.bg }]}>
                  <Ionicons name={statusStyle.icon} size={12} color={statusStyle.color} />
                  <Text style={[styles.statusText, { color: statusStyle.color }]}>
                    {item.apiStatus === 'demo' ? 'Demo' : item.status}
                  </Text>
                </View>
              </View>

              {/* Card Body: Thumbnail & Details */}
              <View style={styles.cardBody}>
                {imageSrc && (
                  <View style={styles.thumbWrapper}>
                    <Image source={imageSrc} style={styles.thumbImg} resizeMode="cover" />
                  </View>
                )}

                <View style={styles.infoCol}>
                  <Text style={styles.orderIdText}>{item.orderNumber || item.id}</Text>
                  <Text style={styles.productNames} numberOfLines={2}>
                    {item.items.map((i) => i.product?.name || i.name || 'Item').join(', ')}
                  </Text>
                  <Text style={styles.dateText}>
                    Ordered on{' '}
                    {new Date(item.date).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'short',
                      year: 'numeric',
                    })}
                  </Text>
                </View>
              </View>

              {/* Card Footer: Amount & Action Button */}
              <View style={styles.cardFooter}>
                <View>
                  <Text style={styles.amountLabel}>Total Amount</Text>
                  <Text style={styles.amountValue}>₦ {item.totalAmount.toLocaleString()}</Text>
                </View>

                <View style={styles.viewActionBtn}>
                  <Text style={styles.viewActionText}>
                    View details
                  </Text>
                  <Ionicons name="chevron-forward" size={13} color={COLORS.emeraldPrimary} />
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {filteredOrders.length === 0 && (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="receipt-outline" size={44} color={COLORS.textSecondary} />
            </View>
            <Text style={styles.emptyTitle}>No Orders Found</Text>
            <Text style={styles.emptySub}>
              You don't have any orders in this category yet.
            </Text>
            <TouchableOpacity
              style={styles.startShopBtn}
              activeOpacity={0.88}
              onPress={() => navigate('home')}
            >
              <Text style={styles.startShopText}>Explore Marketplace</Text>
              <Ionicons name="arrow-forward" size={15} color={COLORS.goldAccent} />
            </TouchableOpacity>
          </View>
        )}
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
  headerTitle: UI.topTitle,
  tabsContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2.5,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: COLORS.emeraldPrimary,
  },
  tabText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  tabTextActive: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.emeraldPrimary,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 24,
    gap: 14,
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  merchantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  merchantName: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  cardBody: {
    flexDirection: 'row',
    paddingVertical: 12,
    alignItems: 'center',
    gap: 12,
  },
  thumbWrapper: {
    width: 62,
    height: 62,
    borderRadius: 12,
    backgroundColor: COLORS.cardBg,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thumbImg: {
    width: '100%',
    height: '100%',
  },
  infoCol: {
    flex: 1,
  },
  orderIdText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 0.8,
    marginBottom: 2,
  },
  productNames: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
    lineHeight: 18,
  },
  dateText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 4,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
  },
  amountLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
  },
  amountValue: {
    fontSize: 15.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
    marginTop: 1,
  },
  viewActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.cardBg,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  viewActionText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 60,
    paddingHorizontal: 24,
  },
  emptyIconCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    marginBottom: 6,
  },
  emptySub: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 20,
  },
  startShopBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: COLORS.brand,
    paddingVertical: 12,
    paddingHorizontal: 22,
    borderRadius: 24,
  },
  startShopText: {
    color: '#FFFFFF',
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
}));
