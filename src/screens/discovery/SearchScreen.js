import React, { useState } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import CatalogueResults from '../../components/CatalogueResults';
import { useNavigation } from '../../navigation/NavigationContext';

export default function SearchScreen() {
  const { goBack, currentRoute, updateCurrentParams } = useNavigation();
  const [query, setQuery] = useState(currentRoute.params?.query || '');
  const term = query.trim();

  return (
    <SafeAreaView style={styles.container}>
      {/* Top Search Header Bar */}
      <View style={styles.searchHeader}>
        <TouchableOpacity accessibilityLabel="Go back" accessibilityRole="button"
          style={styles.headerIconBtn}
          onPress={goBack}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>

        <View style={styles.inputWrapper}>
          <Ionicons name="search-outline" size={18} color="#7E827A" style={styles.searchIcon} />
          <TextInput
            style={styles.input}
            placeholder="Search products or stores"
            placeholderTextColor="#8F948B"
            maxLength={120}
            accessibilityLabel="Search products or stores"
            value={query}
            onChangeText={value => {
              setQuery(value);
              updateCurrentParams({ query: value });
            }}
            returnKeyType="search"
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity accessibilityLabel="Clear search" accessibilityRole="button"
              style={styles.clearButton}
              onPress={() => setQuery('')}
            >
              <Ionicons name="close-circle" size={18} color="#8F948B" />
            </TouchableOpacity>
          )}
        </View>

      </View>
      <CatalogueResults key={term} query={term || undefined}
        heading={term ? 'Search results' : 'Browse products'}
        emptyText={term ? 'No matching products. Try another search.' : 'No products available yet.'} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8E1',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F5F3ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    minHeight: 48,
    backgroundColor: '#F5F3ED',
    borderRadius: 23,
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 14,
    borderWidth: 1,
    borderColor: '#E8E4DA',
  },
  clearButton: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  searchIcon: {
    marginRight: 6,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#1A1D1A',
    paddingVertical: 0,
  },
});
