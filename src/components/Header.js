import React from 'react';
import { View, StyleSheet, TouchableOpacity, Image, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, FONT } from '../theme/colors';
import { useNavigation } from '../navigation/NavigationContext';

export default function Header({ notificationCount, onNotificationPress, isAuthenticated }) {
  const { navigate } = useNavigation();
  return (
    <View style={s.header}>
      <View style={s.row}>
        <Image
          source={require('../../assets/sellfastbuyfast-logo-white.png')}
          style={s.logo}
          resizeMode="contain"
          accessibilityLabel="SellFastBuyFast"
        />
        <View style={{ flex: 1 }} />
        {!isAuthenticated && (
          <TouchableOpacity
            accessibilityRole="button"
            style={s.signIn}
            onPress={() => navigate('auth-signin')}
          >
            <Text style={s.link}>Sign in</Text>
          </TouchableOpacity>
        )}
        <TouchableOpacity
          accessibilityRole="button"
          style={s.bell}
          onPress={onNotificationPress}
          accessibilityLabel={
            notificationCount ? 'Notifications, ' + notificationCount + ' unread' : 'Notifications'
          }
        >
          <Ionicons name="notifications-outline" size={23} color={COLORS.white} />
          {notificationCount > 0 && <View style={s.dot} />}
        </TouchableOpacity>
      </View>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel="Search products"
        style={s.search}
        activeOpacity={0.9}
        onPress={() => navigate('search')}
      >
        <Text style={s.placeholder}>Search products or stores</Text>
        <View style={s.submit}>
          <Ionicons name="search" size={21} color={COLORS.emeraldDark} />
        </View>
      </TouchableOpacity>
    </View>
  );
}
const s = StyleSheet.create({
  header: { backgroundColor: COLORS.emeraldPrimary, paddingHorizontal: 16, paddingBottom: 15, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54 },
  logo: { width: 126, height: 38 },
  signIn: { paddingHorizontal: 10, minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontFamily: FONT.bold, color: COLORS.goldLight },
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  dot: {
    position: 'absolute',
    top: 8,
    right: 10,
    height: 10,
    width: 10,
    borderRadius: 5,
    backgroundColor: COLORS.highlight,
    borderWidth: 1,
    borderColor: COLORS.emeraldDark,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.white,
    borderRadius: 15,
    minHeight: 48,
    paddingLeft: 16,
    padding: 4,
  },
  placeholder: { fontFamily: FONT.medium, color: COLORS.textSecondary, fontSize: 14, flex: 1 },
  submit: {
    width: 50,
    height: 40,
    borderRadius: 12,
    backgroundColor: COLORS.highlight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
