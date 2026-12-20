import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { categoryCovers } from '../data/categoryCovers';
import { FONT } from '../theme/colors';
import { useApp } from '../context/AppContext';
import { useNavigation } from '../navigation/NavigationContext';

const covers = {
  home: 'home-decor',
  kitchen: 'cookware',
  office: 'printers-scanners-supplies',
  'phones-tablets': 'smartphones',
  fashion: 'men-sneakers',
  health: 'oral-care',
  beauty: 'luxury-perfumes',
  electronics: 'headphones',
  computing: 'macbooks',
  grocery: 'breakfast-cereals',
  'garden-outdoors': 'planters-pots',
  automobile: 'tyres-wheels',
  'sporting-goods': 'football-equipment',
  gaming: 'controllers',
  'baby-products': 'baby-toddler-toys',
};

export function SectionLink({ title, action, onPress }) {
  const { COLORS, UI } = useTheme();
  const s = useStyles();
  return (
    <View style={s.row}>
      <Text accessibilityRole="header" style={[UI.heading, { flex: 1 }]}>
        {title}
      </Text>
      {action && (
        <TouchableOpacity
          accessibilityRole="link"
          accessibilityLabel={action + ' · ' + title}
          onPress={onPress}
          style={s.link}
        >
          <Text style={UI.label}>{action}</Text>
          <Ionicons name="chevron-forward" size={14} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
      )}
    </View>
  );
}

export default function DepartmentStrip({ onOpen }) {
  const { COLORS, UI } = useTheme();
  const s = useStyles();
  const { liveCategories } = useApp();
  const { navigate } = useNavigation();
  const open = (slug) =>
    onOpen ? onOpen('category', { categorySlug: slug }) : navigate('category', { categorySlug: slug });
  return (
    <View>
      <SectionLink title="Shop by category" action="Browse all" onPress={() => open()} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.strip}>
        {liveCategories
          .filter((c) => c.id !== 'all')
          .map((c) => {
            const slug = c.slug || c.id;
            const image = categoryCovers[covers[slug]];
            return (
              <TouchableOpacity
                key={slug}
                accessibilityRole="link"
                accessibilityLabel={'Browse ' + c.name}
                style={s.tile}
                onPress={() => open(slug)}
              >
                <View style={s.picture}>
                  {image ? (
                    <Image source={image} resizeMode="contain" style={s.cover} />
                  ) : (
                    <Ionicons name="grid-outline" size={26} color={COLORS.emeraldDark} />
                  )}
                  <View pointerEvents="none" style={UI.photoShade} />
                </View>
                <Text style={s.name}>{c.name}</Text>
              </TouchableOpacity>
            );
          })}
        <TouchableOpacity accessibilityRole="button" onPress={() => open()} style={s.tile}>
          <View style={[s.picture, { backgroundColor: COLORS.emeraldSubtle }]}>
            <Ionicons name="grid" size={24} color={COLORS.emeraldPrimary} />
          </View>
          <Text style={s.name}>Browse all</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, gap: 8, minHeight: 55 },
  link: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  strip: { paddingHorizontal: 12, gap: 6, paddingBottom: 4 },
  tile: { width: 78, alignItems: 'center', gap: 8 },
  picture: {
    borderRadius: 35,
    backgroundColor: COLORS.white,
    height: 70,
    width: 70,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  cover: { width: '84%', height: '84%' },
  name: { fontFamily: FONT.semi, fontSize: 12, textAlign: 'center', color: COLORS.textPrimary },
}));
