import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { View, StyleSheet, TouchableOpacity, Image, Text, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

export default function Header({ notificationCount, onNotificationPress, isAuthenticated }) {
  const { COLORS, dark } = useTheme();
  const s = useStyles();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 360;
  const { navigate } = useNavigation();
  const { addresses, selectedAddressId } = useApp();
  const address = addresses.find(a => a.id === selectedAddressId);
  const location = address && [address.city || address.lga, address.state].filter(Boolean).join(', ');
  return (
    <View style={s.header}>
      <View style={s.row}>
        <Image
          source={dark ? require('../../assets/sellfastbuyfast-logo-white.png') : require('../../assets/sellfastbuyfast-logo.png')}
          style={[s.logo, compact && { width: 84 }]}
          resizeMode="contain"
          accessibilityLabel="SellFastBuyFast"
        />
        <TouchableOpacity style={s.location} accessibilityRole="button" accessibilityLabel={location ? `Delivery location, ${location}` : 'Delivery location'}
          onPress={() => navigate('account-addresses')}>
          <Ionicons name="location-outline" size={16} color={COLORS.emeraldPrimary} />
          <Text style={s.locationName} numberOfLines={1}>{location || 'Deliver to'}</Text>
          {!compact && <Ionicons name="chevron-down" size={12} color={COLORS.textSecondary} />}
        </TouchableOpacity>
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
          <Ionicons name="notifications-outline" size={23} color={COLORS.textPrimary} />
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
        <Ionicons name="search-outline" size={21} color={COLORS.textSecondary} />
        <Text style={s.placeholder}>Search products or stores</Text>
      </TouchableOpacity>
    </View>
  );
}
const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  header: { backgroundColor: COLORS.background, paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54 },
  location: { flex:1, minWidth:44, minHeight:44, alignItems:'center', justifyContent:'center', flexDirection:'row', gap:3 },
  locationName: { fontFamily:FONT.semi,fontSize:12,color:COLORS.textSecondary,flexShrink:1 },
  logo: { width: 102, height: 38 },
  signIn: { paddingHorizontal: 5, minHeight: 44, justifyContent: 'center' },
  link: { fontSize: 14, fontFamily: FONT.bold, color: COLORS.emeraldPrimary },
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
    borderColor: COLORS.background,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    borderRadius: 16,
    minHeight: 46,
    paddingHorizontal: 14,
    gap: 9,
  },
  placeholder: { fontFamily: FONT.medium, color: COLORS.textSecondary, fontSize: 14, flex: 1 },
}));
