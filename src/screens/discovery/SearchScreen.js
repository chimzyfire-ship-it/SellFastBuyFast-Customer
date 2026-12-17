import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  ScrollView,
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { fetchSuggestions } from '../../services/catalogService';

import CatalogueResults from '../../components/CatalogueResults';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';

export default function SearchScreen() {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { goBack, currentRoute, updateCurrentParams, navigate } = useNavigation();
  const { recordSearchQuery, searches, liveCategories } = useApp();
  const [hits, setHits] = useState([]);
  const [editing, setEditing] = useState(true);
  const [query, setQuery] = useState(currentRoute.params?.query || '');
  const term = query.trim();
  const basedOnSearch = currentRoute.params?.discoveryMode === 'based-on-search';

  useEffect(() => {
    setQuery(currentRoute.params?.query || '');
  }, [currentRoute.params?.query]);

  useEffect(() => {
    setHits([]);
    if (term.length < 2 || !editing) return;
    let active = true;
    const timer = setTimeout(() => {
      fetchSuggestions(term).then(rows => { if (active) setHits(rows); }).catch(() => {});
    }, 230);
    return () => { active = false; clearTimeout(timer); };
  }, [term, editing]);

  const choose = ({ label, kind, target }) => {
    Keyboard.dismiss();
    setEditing(false);
    recordSearchQuery(label);
    if (kind === 'store') return navigate('merchant-store', { merchantId: target, merchantName: label });
    if (kind === 'category') return navigate('category', { categorySlug: target });
    setQuery(label);
    updateCurrentParams({ query: label, discoveryMode: null });
  };
  const suggestions = term ? hits.slice(0, 3) : [];
  const localCategories = liveCategories.filter(c => c.name.toLowerCase().startsWith(term.toLowerCase()));
  if (term && editing && localCategories.length && !suggestions.some(hit => hit.kind === 'category')) {
    const c = localCategories[0];
    suggestions.unshift({ label: c.name, kind: 'category', target: c.slug || c.id });
  }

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
          <Ionicons name="search-outline" size={18} color={COLORS.textMuted} style={styles.searchIcon} />
          <TextInput
            autoFocus={!basedOnSearch}
            style={styles.input}
            placeholder="Search products or stores"
            placeholderTextColor={COLORS.textMuted}
            maxLength={120}
            accessibilityLabel="Search products or stores"
            value={query}
            onChangeText={value => {
              setEditing(true);
              setQuery(value);
              updateCurrentParams({ query: value });
            }}
            returnKeyType="search"
            onSubmitEditing={() => choose({label: term})}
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
              <Ionicons name="close-circle" size={18} color={COLORS.textMuted} />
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
      {!term && searches.length > 0 && <ScrollView horizontal keyboardShouldPersistTaps="handled"
        style={{flexGrow:0, maxHeight:62}} contentContainerStyle={styles.recent} showsHorizontalScrollIndicator={false}>
        {searches.map(label => <TouchableOpacity key={label} style={styles.pill} accessibilityRole="button" onPress={() => choose({label})}>
          <Ionicons name="time-outline" color={COLORS.textSecondary} size={16}/>
          <Text numberOfLines={1} style={[UI.label, {maxWidth:190}]}>{label}</Text>
        </TouchableOpacity>)}
      </ScrollView>}
      {suggestions.map(({kind,label,target}) => <TouchableOpacity
        key={kind+label+target} accessibilityRole="button" onPress={() => choose({kind,label,target})} style={styles.hit}>
        <Ionicons name={kind === 'store' ? 'storefront-outline' : kind === 'category' ? 'grid-outline' : 'search-outline'} color={COLORS.emeraldPrimary} size={18}/>
        <Text style={[UI.label,{flex:1}]} numberOfLines={1}>{label}</Text>
        <Text style={styles.browseHint}>{kind === 'category' ? 'Category' : kind === 'store' ? 'Store' : 'Search'}</Text>
      </TouchableOpacity>)}
      {basedOnSearch && !term ? (
        <View style={styles.emptySearch}>
          <Ionicons name="search-outline" size={30} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No products yet</Text>
          <Text style={styles.emptyCopy}>Search for a product and we’ll show matching items here.</Text>
        </View>
      ) : (
        <CatalogueResults key={term} query={term || undefined}
          onSelect={() => recordSearchQuery(term)} bottomInset={24}
          heading={basedOnSearch && term ? 'Based on your search' : term ? 'Search results' : 'Browse products'}
          emptyText={term ? 'Try another search or browse categories.' : 'Products will appear here when they are available.'} />
      )}
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  recent: {gap: 8, paddingHorizontal:16, paddingVertical:8},
  pill: {...UI.surface, borderRadius:22, gap:6, flexDirection:'row', alignItems:'center', paddingHorizontal:12, minHeight:44},
  hit: {backgroundColor:COLORS.surface, minHeight:46, gap:12, flexDirection:'row', alignItems:'center', paddingHorizontal:18, borderBottomWidth:1, borderColor:COLORS.borderLight},
  searchHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    gap: 10,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  browseRow: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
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
    borderColor: COLORS.borderLight,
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
    color: COLORS.textPrimary,
    paddingVertical: 0,
  },
}));
