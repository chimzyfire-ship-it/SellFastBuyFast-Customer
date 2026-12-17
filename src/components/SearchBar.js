import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { View, TextInput, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';


export default function SearchBar({ value, onChangeText, onScanPress, onFilterPress, showFilterButton = true }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.container}>
      <View style={styles.inputWrapper}>
        <Ionicons name="search-outline" size={19} color={COLORS.textMuted} style={styles.searchIcon} />
        <TextInput accessibilityLabel="Search products"
          style={styles.input}
          placeholder="Search authentic luxury, designers, tech..."
          placeholderTextColor={COLORS.textMuted}
          value={value}
          onChangeText={onChangeText}
          returnKeyType="search"
        />
        {value?.length > 0 && (
          <TouchableOpacity accessibilityLabel="Clear search" accessibilityRole="button" onPress={() => onChangeText('')} style={styles.clearButton}>
            <Ionicons name="close-circle" size={17} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      </View>

      {showFilterButton && <TouchableOpacity accessibilityRole="button"
        style={styles.filterButton}
        activeOpacity={0.85}
        onPress={onFilterPress || onScanPress}
        accessibilityLabel="Open filters"
      >
        <Ionicons name="options-outline" size={21} color={COLORS.white} />
      </TouchableOpacity>}
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginTop: 4,
    marginBottom: 12,
    gap: 10,
  },
  inputWrapper: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 25,
    height: 50,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  searchIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: COLORS.textPrimary,
    fontFamily: 'PlusJakartaSans-Medium',
    includeFontPadding: false,
    paddingVertical: 0,
  },
  clearButton: {
    padding: 4,
  },
  filterButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
}));
