import { themedSheet, useTheme } from '../../theme/Theme';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useNavigation } from '../../navigation/NavigationContext';

export default function CheckoutFailedScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { currentRoute, navigate } = useNavigation();
  const reason = currentRoute.params?.reason || 'Transaction was canceled or could not be authorized by your issuing bank.';

  const pending = currentRoute.params?.pending;

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.iconCircleOuter}>
          <View style={styles.iconCircleInner}>
            <Ionicons name={pending ? "time-outline" : "close"} size={36} color="#FFFFFF" />
          </View>
        </View>

        <View style={styles.contentBlock}>
          <Text style={styles.titleText}>{pending ? 'Payment confirmation pending' : 'Payment not completed'}</Text>
          <Text style={styles.subtitleText}>
            {pending ? 'Check your order status before making another payment.' : 'Your items are still in your bag.'}
          </Text>

          {/* Provider / Gateway Explanation Card */}
          <View style={styles.reasonCard}>
            <View style={styles.reasonHeader}>
              <Ionicons name="alert-circle-outline" size={16} color={COLORS.badgeRed} />
              <Text style={styles.reasonLabel}>PROVIDER NOTICE</Text>
            </View>
            <Text style={styles.reasonText}>{reason}</Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionsColumn}>
            <TouchableOpacity
              style={styles.retryBtn}
              activeOpacity={0.88}
              onPress={() => navigate(pending ? 'orders' : 'checkout-delivery')}
            >
              <Ionicons name="refresh" size={17} color="#FFFFFF" />
              <Text style={styles.retryBtnText}>{pending ? 'View my orders' : 'Review delivery and retry'}</Text>
              <View style={styles.btnIconBadge}>
                <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
              </View>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.bagBtn}
              activeOpacity={0.8}
              onPress={() => navigate('bag')}
            >
              <Text style={styles.bagBtnText}>Return to Shopping Bag</Text>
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
  content: {
    flexGrow: 1,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleOuter: {
    width: 86,
    height: 86,
    borderRadius: 43,
    backgroundColor: COLORS.warningSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
    borderWidth: 2,
    borderColor: COLORS.badgeRed,
    shadowColor: COLORS.badgeRed,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 4,
  },
  iconCircleInner: {
    width: 66,
    height: 66,
    borderRadius: 33,
    backgroundColor: COLORS.badgeRed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentBlock: {
    width: '100%',
    alignItems: 'center',
  },
  titleText: {
    fontSize: 24,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    textAlign: 'center',
    marginBottom: 8,
  },
  subtitleText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 12,
  },
  reasonCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    width: '100%',
    marginVertical: 22,
    borderWidth: 1,
    borderColor: '#FED7D7',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  reasonHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  reasonLabel: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.badgeRed,
    letterSpacing: 1,
  },
  reasonText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  actionsColumn: {
    width: '100%',
    gap: 10,
  },
  retryBtn: {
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
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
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
  bagBtn: {
    backgroundColor: COLORS.surface,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  bagBtnText: {
    color: COLORS.emeraldPrimary,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
}));
