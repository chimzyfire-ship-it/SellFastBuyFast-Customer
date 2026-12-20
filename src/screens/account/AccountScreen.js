import { supabase } from '../../lib/supabase';
import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useState, useEffect } from 'react';
import { Image, TextInput, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import { purchaseIds, shoppable } from '../../services/recommendations';
import { fetchByIds } from '../../services/catalogService';
import ProductShelf from '../../components/ProductShelf';

function ProfileRow({ icon, title, onPress, detail }) {
  const { COLORS } = useTheme();
  const s = useStyles();
  return (
    <TouchableOpacity accessibilityRole="button" onPress={onPress} style={s.row}>
      <View style={s.symbol}>
        <Ionicons name={icon} size={20} color={COLORS.emeraldPrimary} />
      </View>
      <Text style={s.rowTitle}>{title}</Text>
      {!!detail && <Text style={s.detail}>{detail}</Text>}
      <Ionicons name="chevron-forward" size={16} color={COLORS.textMuted} />
    </TouchableOpacity>
  );
}

export default function AccountScreen() {
  const { COLORS, UI } = useTheme();
  const s = useStyles();
  const { user, isAuthenticated, signOut, orders, wishlist, unreadNotifsCount, recentlyViewed, searches, clearActivity, showToast } = useApp();
  const { navigate } = useNavigation();
  const [failed, setFailed] = useState(false);
  const [receiptEmail,setReceiptEmail] = useState('');
  const [sending,setSending] = useState(false);
  const linkEmail = async () => {
    if (sending) return;
    setSending(true);
    try {
      const {error}=await supabase.auth.updateUser({email:receiptEmail.trim()},{
        emailRedirectTo:(process.env.EXPO_PUBLIC_ACCOUNT_URL || 'https://www.sellfastbuyfast.com')+'/account-access.html'
      });
      if(error) throw error;
      showToast('Check your email to confirm it, then sign back in.');
    } catch { showToast('Could not add this email. Check the address and try again.'); }
    finally { setSending(false); }
  };
  const [info, setInfo] = useState(false);
  const [buyAgain, setBuyAgain] = useState([]);
  const activeOrders = orders.filter(o => ['payment_confirmed','processing','in_transit'].includes(o.apiStatus));
  const purchased = purchaseIds(orders).join(',');
  useEffect(() => {
    let current = true;
    setBuyAgain([]);
    if (purchased) fetchByIds(purchased.split(',')).then(items => {
      if (current) setBuyAgain(items.filter(shoppable));
    }).catch(() => {});
    return () => { current = false; };
  }, [purchased]);
  const { mode, changeMode } = useTheme();
  const initials = user.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
  const shortcuts = [
    ['orders', 'cube-outline', 'Orders', orders.length],
    ['saved', 'heart-outline', 'Saved', wishlist.length],
    ['return-status', 'return-up-back-outline', 'Returns', 0],
  ];
  return (
    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
      <View style={s.head}>
        <Text accessibilityRole="header" style={UI.title}>
          Profile
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          style={UI.iconButton}
          onPress={() => navigate('account-notifications')}
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.emeraldPrimary} />
          {unreadNotifsCount > 0 && <View style={s.dot} />}
        </TouchableOpacity>
      </View>
      <View style={s.hero}>
        <View style={s.identity}>
          <View style={s.avatar}>
            {isAuthenticated ? (
              user.avatar && !failed ? (
                <Image
                  source={{ uri: user.avatar }}
                  onError={() => setFailed(true)}
                  style={StyleSheet.absoluteFill}
                />
              ) : (
                <Text style={[UI.heading,{color: COLORS.onGold}]}>{initials}</Text>
              )
            ) : (
              <Ionicons name="person-outline" size={28} color={COLORS.onGold} />
            )}
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.name}>
              {isAuthenticated ? user.name : 'Shopping as a guest'}{' '}
              {user.verified && <Ionicons name="checkmark-circle" size={18} color={COLORS.goldLight} />}
            </Text>
            {isAuthenticated ? (
              [user.email, user.phone, user.memberSince && 'Member since ' + user.memberSince]
                .filter(Boolean)
                .map((line) => (
                  <Text key={line} style={s.meta}>
                    {line}
                  </Text>
                ))
            ) : (
              <Text style={s.meta}>Sign in to keep your bag and saved items across visits.</Text>
            )}
          </View>
        </View>
        {isAuthenticated && !user.email && <View style={{gap:8}}>
          <Text style={s.meta}>Add an email for delivery and payment receipts before checkout.</Text>
          <TextInput accessibilityLabel="Receipt email" keyboardType="email-address" autoCapitalize="none" value={receiptEmail}
            onChangeText={setReceiptEmail} style={{minHeight:48,backgroundColor:COLORS.white,color:COLORS.emeraldDark,padding:12,borderRadius:10}} />
          <TouchableOpacity accessibilityRole="button" style={s.signIn} disabled={sending} onPress={linkEmail}>
            <Text style={[UI.actionText,{color:COLORS.emeraldDark}]}>{sending?'Sending…':'Verify email'}</Text>
          </TouchableOpacity>
        </View>}
        {!isAuthenticated && (
          <View style={s.actions}>
            <TouchableOpacity
              accessibilityRole="button"
              style={s.signIn}
              onPress={() => navigate('auth-signin')}
            >
              <Text style={[UI.actionText, { color: COLORS.emeraldDark }]}>Sign in</Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              style={s.register}
              onPress={() => navigate('auth-signup')}
            >
              <Text style={UI.actionText}>Create account</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
      <View style={s.shortcuts}>
        {shortcuts.map(([route, icon, label, count]) => (
          <TouchableOpacity
            key={route}
            style={s.shortcut}
            accessibilityRole="button"
            onPress={() => navigate(route)}
          >
            <Ionicons name={icon} size={24} color={COLORS.emeraldPrimary} />
            <Text style={UI.label}>
              {label}
              {count > 0 ? ' · ' + count : ''}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {!isAuthenticated && <Text style={[UI.body,{marginHorizontal:18}]}>
        Guest searches and recently viewed items stay in this session. Signing in carries over your bag and saved items.
      </Text>}
      {activeOrders.length > 0 && <Text style={s.group}>Active orders</Text>}
      {activeOrders.slice(0, 3).map(order => <TouchableOpacity key={order.id} accessibilityRole="button"
        style={s.delivery} onPress={() => navigate('order-tracking', {orderId: order.id})}>
        <Ionicons name="cube-outline" size={24} color={COLORS.emeraldPrimary}/>
        <View style={{flex:1}}>
          <Text style={UI.label}>{order.status} · {order.merchantName}</Text>
          <Text numberOfLines={1} style={UI.body}>{order.items.map(item => item.name).join(', ')}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={COLORS.emeraldPrimary}/>
      </TouchableOpacity>)}
      <ProductShelf title="Buy again" products={buyAgain}/>
      <ProductShelf
        title="Recently viewed"
        products={recentlyViewed}
        onSeeAll={() =>
          navigate('category', { categorySlug: 'all', view: 'listing', discoveryMode: 'recently-viewed' })
        }
      />
      {(recentlyViewed.length > 0 || searches.length > 0) && <TouchableOpacity
        accessibilityRole="button" style={{padding:16, alignSelf:'flex-start'}}
        onPress={() => { clearActivity(); showToast('Searches and recently viewed items cleared'); }}>
        <Text style={UI.label}>Clear browsing activity</Text>
      </TouchableOpacity>}
      <Text style={s.group}>Your account</Text>
      <View style={s.list}>
        <ProfileRow
          icon="location-outline"
          title="Delivery addresses"
          onPress={() => navigate('account-addresses')}
        />
        <ProfileRow
          icon="notifications-outline"
          title="Notifications"
          detail={unreadNotifsCount ? unreadNotifsCount + ' new' : ''}
          onPress={() => navigate('account-notifications')}
        />
        <ProfileRow
          icon="shield-checkmark-outline"
          title="Privacy & security"
          onPress={() => navigate('account-privacy')}
        />
      </View>
      <Text style={s.group}>Appearance on this device</Text>
      <View style={s.appearance}>
        {['system','light','dark'].map(value => <TouchableOpacity key={value} accessibilityRole="radio"
          accessibilityState={{checked: mode === value}} style={[s.mode, mode === value && {backgroundColor:COLORS.brand}]}
          onPress={() => changeMode(value)}>
          <Text style={mode === value ? UI.actionText : UI.label}>{value[0].toUpperCase()+value.slice(1)}</Text>
        </TouchableOpacity>)}
      </View>
      <Text style={s.group}>Help & support</Text>
      <View style={s.list}>
        <ProfileRow
          icon="chatbubbles-outline"
          title="Contact support"
          onPress={() => navigate('create-ticket')}
        />
        <ProfileRow
          icon="storefront-outline"
          title="Sell on SellFastBuyFast"
          onPress={() => navigate('create-ticket', { topic: 'selling' })}
        />
        <ProfileRow
          icon="information-circle-outline"
          title="Shopping & returns"
          onPress={() => setInfo(!info)}
        />
        {info && (
          <Text style={[UI.body, { padding: 16 }]}>
            Check out with one store at a time. Open an order to follow delivery, request a return or ask for
            help with an item.
          </Text>
        )}
      </View>
      {isAuthenticated && (
        <TouchableOpacity
          style={s.logout}
          accessibilityRole="button"
          onPress={() => signOut({ redirectToSignIn: true })}
        >
          <Ionicons name="log-out-outline" size={19} color={COLORS.badgeRed} />
          <Text style={[UI.label, { color: COLORS.badgeRed }]}>Sign out</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}
const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  head: {
    paddingHorizontal: 16,
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dot: {
    position: 'absolute',
    top: 8,
    right: 10,
    width: 9,
    height: 9,
    borderRadius: 5,
    backgroundColor: COLORS.badgeRed,
  },
  hero: {
    backgroundColor: COLORS.brand,
    marginHorizontal: 16,
    borderRadius: 22,
    padding: 18,
    gap: 18,
  },
  identity: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: COLORS.goldLight,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  name: { fontFamily: FONT.heavy, color: COLORS.white, fontSize: 19, letterSpacing: -0.5 },
  meta: { ...UI.body, fontSize: 13, lineHeight: 19, color: COLORS.textOnDark },
  actions: { flexDirection: 'row', gap: 10 },
  signIn: { ...UI.action, flex: 1, minHeight: 46, paddingHorizontal: 4, backgroundColor: COLORS.highlight },
  register: {
    ...UI.action,
    flex: 1.35,
    minHeight: 46,
    paddingHorizontal: 4,
    borderWidth: 1,
    borderColor: '#72998C',
  },
  appearance: {...UI.surface,marginHorizontal:16,padding:4,flexDirection:'row'},
  mode: {flex:1,minHeight:46,justifyContent:'center',alignItems:'center',borderRadius:14},
  delivery: {...UI.surface,padding:15,flexDirection:'row',marginHorizontal:16,marginBottom:8,alignItems:'center',gap:12},
  shortcuts: { flexDirection: 'row', gap: 9, margin: 16 },
  shortcut: { ...UI.surface, flex: 1, alignItems: 'center', justifyContent: 'center', gap: 7, minHeight: 86 },
  group: { ...UI.heading, marginHorizontal: 16, marginTop: 9, marginBottom: 12, fontSize: 17 },
  list: { ...UI.surface, marginHorizontal: 16, marginBottom: 12, paddingHorizontal: 14 },
  row: { minHeight: 64, flexDirection: 'row', gap: 12, alignItems: 'center' },
  symbol: { ...UI.iconButton, width: 38, height: 38, backgroundColor: COLORS.emeraldSubtle },
  rowTitle: { ...UI.label, color: COLORS.textPrimary, fontSize: 14, flex: 1 },
  detail: { ...UI.label, color: COLORS.goldDark },
  logout: { ...UI.action, backgroundColor: 'transparent' },
}));
