import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { Image, View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';
import { SectionLink } from './DepartmentStrip';

export default function StoreShelf({ shops, open }) {
  const { COLORS } = useTheme();
  const s = useStyles();
  if (!shops.length) return null;
  return <View>
    <SectionLink title="Featured stores" />
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.row}>
      {shops.map(p => <TouchableOpacity key={p.merchantId} style={s.shop}
        accessibilityRole="link" accessibilityLabel={'Visit ' + p.merchant}
        onPress={() => open('merchant-store', { merchantId: p.merchantId, merchantName: p.merchant })}>
        <View style={s.copy}>
          <Ionicons name="storefront-outline" color={COLORS.goldLight} size={22}/>
          <Text numberOfLines={2} style={s.title}>{p.merchant}</Text>
          <Text style={s.link}>Visit store  →</Text>
        </View>
        {p.image && <Image resizeMode="contain" style={s.photo} source={{ uri: p.image }} />}
      </TouchableOpacity>)}
    </ScrollView>
  </View>;
}
const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  row: { gap: 12, paddingHorizontal: 16, paddingBottom: 12 },
  shop: { backgroundColor: COLORS.brand, flexDirection: 'row', width: 264, padding: 14, borderRadius: 20, alignItems: 'center' },
  copy: { flex: 1, gap: 7, paddingRight: 8 },
  title: { ...UI.actionText, textAlign: 'left', fontSize: 16 },
  link: { color: COLORS.goldLight, fontFamily: FONT.bold, fontSize: 12 },
  photo: { width: 96, height: 100, backgroundColor: COLORS.white, borderRadius: 14 },
}));
