import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { View, StyleSheet, TouchableOpacity, Image, Text } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

export default function Header({ notificationCount, onNotificationPress, isAuthenticated }) {
  const { COLORS } = useTheme();
  const s = useStyles();
  const { navigate } = useNavigation();
  const { addresses, selectedAddressId } = useApp();
  const address = addresses.find(a => a.id === selectedAddressId);
  return (
    <View style={s.header}>
      <View style={s.row}>
        <Image
          source={require('../../assets/sellfastbuyfast-logo-white.png')}
          style={s.logo}
          resizeMode="contain"
          accessibilityLabel="SellFastBuyFast"
        />
        <TouchableOpacity style={s.location} accessibilityRole="button" accessibilityLabel="Delivery location"
          onPress={() => navigate('account-addresses')}>
          <Ionicons name="location-outline" size={16} color={COLORS.goldLight} />
          <Text style={s.locationName} numberOfLines={1}>{address ? address.city + ', ' + address.state : 'Deliver to'}</Text>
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
const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  header: { backgroundColor: COLORS.brand, paddingHorizontal: 16, paddingBottom: 15, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 54 },
  location: { flex:1, minHeight:44, alignItems:'center', justifyContent:'center', flexDirection:'row', gap:3 },
  locationName: { fontFamily:FONT.semi,fontSize:12,color:COLORS.white,flexShrink:1 },
  logo: { width: 106, height: 38 },
  signIn: { paddingHorizontal: 6, minHeight: 44, justifyContent: 'center' },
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
    backgroundColor: COLORS.surface,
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
}));
