import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../theme/colors';

export const DISCOVERY_PILLS = [
  { id: 'based-on-search', label: 'Based on your search', icon: 'search-outline' },
  { id: 'recently-viewed', label: 'Recently viewed', icon: 'time-outline' },
  { id: 'top-sellers', label: 'Top sellers', icon: 'storefront-outline' },
  { id: 'holiday-deals', label: 'Holiday sales deals', icon: 'gift-outline' },
  { id: 'customer-saves', label: 'Customer saves', icon: 'heart-outline' },
  { id: 'new-arrivals', label: 'New arrivals', icon: 'sparkles-outline' },
  { id: 'top-selling', label: 'Top selling items', icon: 'trending-up-outline' },
];

export default function DiscoveryPills({ onSelect }) {
  return (
    <View style={styles.container}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {DISCOVERY_PILLS.map(pill => (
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

const styles = StyleSheet.create({
  container: {
    marginTop: 4,
    marginBottom: 14,
  },
  row: {
    paddingHorizontal: 20,
    gap: 8,
  },
  pill: {
    minHeight: 40,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingHorizontal: 14,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: '#E3E1DA',
    backgroundColor: '#FFFFFF',
  },
  pillPressed: {
    backgroundColor: '#F0F5F1',
    borderColor: COLORS.emeraldPrimary,
  },
  label: {
    color: COLORS.textPrimary,
    fontFamily: 'PlusJakartaSans-SemiBold',
    fontSize: 11,
  },
});
