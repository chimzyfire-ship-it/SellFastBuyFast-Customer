import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';


export default function DiscoveryPills({ onSelect, hasSearch, hasSales }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const links = [
    { id: 'new-arrivals', label: 'New arrivals', icon: 'sparkles-outline' },
    { id: 'budget', label: 'Up to ₦20,000', icon: 'pricetag-outline' },
    { id: 'price-low', label: 'Lowest price', icon: 'arrow-down-outline' },
  ];
  if (hasSearch) links.unshift({ id: 'based-on-search', label: 'Last search', icon: 'search-outline' });
  if (hasSales) links.push({ id: 'top-selling', label: 'Best sellers', icon: 'trending-up-outline' });
  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {links.map((pill) => (
          <Pressable
            key={pill.id}
            accessibilityRole="button"
            accessibilityLabel={pill.label}
            onPress={() => onSelect?.(pill.id)}
            style={({ pressed }) => [styles.pill, pressed && styles.pillPressed]}
          >
            <Ionicons name={pill.icon} size={15} color={COLORS.emeraldPrimary} />
            <Text style={styles.label}>{pill.label}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  container: {
    marginTop: 14,
    marginBottom: 14,
  },
  row: {
    paddingHorizontal: 16,
    gap: 8,
  },
  pill: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    backgroundColor: COLORS.surface,
  },
  pillPressed: {
    backgroundColor: COLORS.emeraldSubtle,
    borderColor: COLORS.emeraldPrimary,
  },
  label: {
    color: COLORS.textPrimary,
    fontFamily: 'PlusJakartaSans-SemiBold',
    fontSize: 12,
  },
}));
