import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme/colors';
import CatalogueResults from '../../components/CatalogueResults';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';

export default function SearchScreen() {
  const { goBack, currentRoute, updateCurrentParams, navigate } = useNavigation();
  const { recordSearchQuery } = useApp();
  const [query, setQuery] = useState(currentRoute.params?.query || '');
  const term = query.trim();
  const basedOnSearch = currentRoute.params?.discoveryMode === 'based-on-search';

  useEffect(() => {
    setQuery(currentRoute.params?.query || '');
  }, [currentRoute.params?.query]);

  useEffect(() => {
    if (!term) return undefined;
    const timer = setTimeout(() => recordSearchQuery(term), 400);
    return () => clearTimeout(timer);
  }, [term, recordSearchQuery]);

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
            autoFocus={!basedOnSearch}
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
            onSubmitEditing={() => {
              Keyboard.dismiss();
              recordSearchQuery(term);
            }}
            autoCapitalize="none"
          />
          {query.length > 0 && (
            <TouchableOpacity accessibilityLabel="Clear search" accessibilityRole="button"
              style={styles.clearButton}
              onPress={() => {
                setQuery('');
                updateCurrentParams({ query: '', discoveryMode: null });
              }}
            >
              <Ionicons name="close-circle" size={18} color="#8F948B" />
            </TouchableOpacity>
          )}
        </View>

      </View>
      <View style={styles.browseRow}>
        <Text style={styles.browseHint}>Explore</Text>
        <TouchableOpacity accessibilityRole="button" onPress={() => navigate('category')} style={styles.browseButton}>
          <Text style={styles.browseButtonText}>Browse categories</Text>
          <Ionicons name="chevron-forward" size={15} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
      </View>
      {basedOnSearch && !term ? (
        <View style={styles.emptySearch}>
          <Ionicons name="search-outline" size={30} color="#858A82" />
          <Text style={styles.emptyTitle}>No products yet</Text>
          <Text style={styles.emptyCopy}>Search for a product and we’ll show matching items here.</Text>
        </View>
      ) : (
        <CatalogueResults key={term} query={term || undefined}
          bottomInset={24}
          heading={basedOnSearch && term ? 'Based on your search' : term ? 'Search results' : 'Browse products'}
          emptyText={term ? 'Try another search or browse categories.' : 'Products will appear here when they are available.'} />
      )}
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
  browseRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#ECE8E1',
  },
  browseHint: {
    color: COLORS.textSecondary,
    fontFamily: 'PlusJakartaSans-Medium',
    fontSize: 12,
  },
  browseButton: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  browseButtonText: {
    color: COLORS.emeraldPrimary,
    fontFamily: 'PlusJakartaSans-Bold',
    fontSize: 12,
  },
  emptySearch: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 30,
    paddingBottom: 36,
  },
  emptyTitle: {
    marginTop: 12,
    color: COLORS.textPrimary,
    fontFamily: 'PlusJakartaSans-Bold',
    fontSize: 16,
  },
  emptyCopy: {
    marginTop: 5,
    color: COLORS.textSecondary,
    fontFamily: 'PlusJakartaSans-Regular',
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  headerIconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inputWrapper: {
    flex: 1,
    minHeight: 48,
    backgroundColor: COLORS.cardBg,
    borderRadius: 14,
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
    minWidth: 0,
    minHeight: 44,
    flex: 1,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: '#1A1D1A',
    paddingVertical: 0,
  },
});
