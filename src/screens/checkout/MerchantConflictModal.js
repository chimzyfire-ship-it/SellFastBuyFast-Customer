import { themedSheet, useTheme } from '../../theme/Theme';
import AppModal from '../../components/AppModal';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';

export default function MerchantConflictModal() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const {
    isMerchantConflictOpen,
    pendingConflictProduct,
    cart,
    replaceCartWithProduct,
    cancelMerchantConflict,
  } = useApp();

  if (!isMerchantConflictOpen || !pendingConflictProduct) return null;

  const currentMerchant = cart[0]?.product?.merchant || 'SellFast Tech';
  const newMerchant = pendingConflictProduct.product?.merchant || 'Luxe Footwear NG';

  return (
    <AppModal onRequestClose={cancelMerchantConflict} visible={isMerchantConflictOpen} transparent>
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          {/* Store Icon Badge */}
          <View style={styles.iconCircle}>
            <Ionicons name="storefront" size={26} color={COLORS.goldAccent} />
          </View>

          <Text style={styles.title}>Single-Merchant Bag Notice</Text>
          <Text style={styles.subtitle}>
            SellFastBuyFast orders are dispatched and fulfilled by a single merchant per checkout package.
          </Text>

          {/* Visual Merchant Comparison Box */}
          <View style={styles.comparisonBox}>
            <View style={styles.merchantRowItem}>
              <Text style={styles.comparisonLabel}>CURRENT BAG</Text>
              <Text style={styles.currentMerchantText}>{currentMerchant}</Text>
            </View>

            <View style={styles.switchArrowBadge}>
              <Ionicons name="arrow-down" size={14} color={COLORS.emeraldPrimary} />
            </View>

            <View style={styles.merchantRowItem}>
              <Text style={styles.comparisonLabel}>NEW MERCHANT</Text>
              <Text style={styles.newMerchantText}>{newMerchant}</Text>
            </View>
          </View>

          <Text style={styles.helperText}>
            Adding this item will start a new cart with products from{' '}
            <Text style={{ fontWeight: '700', color: COLORS.emeraldPrimary }}>{newMerchant}</Text>.
          </Text>

          {/* Action Buttons */}
          <View style={styles.actionColumn}>
            <TouchableOpacity
              style={styles.replaceBtn}
              activeOpacity={0.88}
              onPress={replaceCartWithProduct}
            >
              <Text style={styles.replaceBtnText}>Replace Bag Items</Text>
              <View style={styles.btnIconBadge}>
                <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.keepBtn}
              activeOpacity={0.75}
              onPress={cancelMerchantConflict}
            >
              <Text style={styles.keepBtnText}>Keep Current Bag</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </AppModal>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(7, 32, 25, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 22,
  },
  dialog: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 24,
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 12,
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
    borderWidth: 2,
    borderColor: COLORS.goldAccent,
  },
  title: {
    fontSize: 21,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
    paddingHorizontal: 8,
  },
  comparisonBox: {
    backgroundColor: COLORS.warmSurface,
    borderRadius: 18,
    padding: 14,
    width: '100%',
    marginVertical: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    gap: 8,
  },
  merchantRowItem: {
    width: '100%',
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  comparisonLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 0.8,
  },
  currentMerchantText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  switchArrowBadge: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.warmSurface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newMerchantText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.emeraldPrimary,
    marginTop: 2,
  },
  helperText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 17,
    marginBottom: 20,
    paddingHorizontal: 10,
  },
  actionColumn: {
    width: '100%',
    gap: 8,
  },
  replaceBtn: {
    backgroundColor: COLORS.brand,
    height: 50,
    borderRadius: 25,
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
  replaceBtnText: {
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
  },
  keepBtn: {
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  keepBtnText: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
  },
}));
