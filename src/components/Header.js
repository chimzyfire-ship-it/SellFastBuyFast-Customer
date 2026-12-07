import React from 'react';
import { View, StyleSheet, TouchableOpacity, Image, Platform, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../theme/colors';

export default function Header({
  cartCount = 0,
  notificationCount = 0,
  onCartPress,
  onNotificationPress,
}) {
  return (
    <View style={styles.headerContainer}>
      <Image
        source={require('../../assets/sellfastbuyfast-logo.png')}
        style={styles.logoImage}
        resizeMode="contain"
        accessibilityLabel="SellFastBuyFast"
      />

      <View style={styles.actions}>
        <TouchableOpacity
          accessibilityRole="button"
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={onCartPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={cartCount > 0 ? `Shopping bag, ${cartCount} items` : 'Shopping bag'}
        >
          <Ionicons name="bag-handle-outline" size={24} color={COLORS.emeraldPrimary} />
          {cartCount > 0 && (
            <View style={styles.cartBadge}>
              <Text style={styles.cartBadgeText}>{cartCount > 99 ? '99+' : cartCount}</Text>
            </View>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          accessibilityRole="button"
          style={styles.actionButton}
          activeOpacity={0.75}
          onPress={onNotificationPress}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={notificationCount > 0 ? `Notifications, ${notificationCount} unread` : 'Notifications'}
        >
          <Ionicons name="notifications-outline" size={24} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  headerContainer: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'ios' ? 8 : 12,
    paddingBottom: 6,
    backgroundColor: 'transparent',
    minHeight: 52,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  logoImage: {
    height: 38,
    width: 152,
  },
  actionButton: {
    position: 'relative',
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cartBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: COLORS.badgeRed,
    borderWidth: 1.5,
    borderColor: COLORS.background,
  },
  cartBadgeText: {
    color: COLORS.white,
    fontSize: 8.5,
    fontWeight: '800',
    fontFamily: 'PlusJakartaSans-ExtraBold',
  },
});
