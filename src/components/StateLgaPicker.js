import { themedSheet, useTheme } from '../theme/Theme';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  ScrollView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';

export const ALL_NIGERIAN_STATES = [
  { state: 'Abia State', lga: 'Aba Central / Umuahia' },
  { state: 'Adamawa State', lga: 'Yola / Jimeta' },
  { state: 'Akwa Ibom State', lga: 'Uyo Municipal' },
  { state: 'Anambra State', lga: 'Awka / Onitsha' },
  { state: 'Bauchi State', lga: 'Bauchi Central' },
  { state: 'Bayelsa State', lga: 'Yenagoa' },
  { state: 'Benue State', lga: 'Makurdi' },
  { state: 'Borno State', lga: 'Maiduguri' },
  { state: 'Cross River State', lga: 'Calabar Municipal' },
  { state: 'Delta State', lga: 'Warri / Asaba' },
  { state: 'Ebonyi State', lga: 'Abakaliki' },
  { state: 'Edo State', lga: 'Benin City' },
  { state: 'Ekiti State', lga: 'Ado Ekiti' },
  { state: 'Enugu State', lga: 'Enugu Urban / Independence Layout' },
  { state: 'Gombe State', lga: 'Gombe Central' },
  { state: 'Imo State', lga: 'Owerri Municipal' },
  { state: 'Jigawa State', lga: 'Dutse' },
  { state: 'Kaduna State', lga: 'Kaduna Central / Barnawa' },
  { state: 'Kano State', lga: 'Kano Municipal / Nassarawa' },
  { state: 'Katsina State', lga: 'Katsina Central' },
  { state: 'Kebbi State', lga: 'Birnin Kebbi' },
  { state: 'Kogi State', lga: 'Lokoja' },
  { state: 'Kwara State', lga: 'Ilorin Central' },
  { state: 'Lagos State', lga: 'Lekki Phase 1 / Victoria Island' },
  { state: 'Lagos State', lga: 'Ikeja GRA / Allen Avenue' },
  { state: 'Lagos State', lga: 'Yaba / Commercial Avenue' },
  { state: 'Lagos State', lga: 'Surulere / Maryland' },
  { state: 'Lagos State', lga: 'Ikoyi / Banana Island' },
  { state: 'Nasarawa State', lga: 'Lafia / Karu' },
  { state: 'Niger State', lga: 'Minna' },
  { state: 'Ogun State', lga: 'Abeokuta / Ota' },
  { state: 'Ondo State', lga: 'Akure' },
  { state: 'Osun State', lga: 'Osogbo' },
  { state: 'Oyo State', lga: 'Ibadan (Bodija / Ring Road)' },
  { state: 'Plateau State', lga: 'Jos North / Rayfield' },
  { state: 'Rivers State', lga: 'Port Harcourt GRA Phase 2' },
  { state: 'Sokoto State', lga: 'Sokoto Metropolis' },
  { state: 'Taraba State', lga: 'Jalingo' },
  { state: 'Yobe State', lga: 'Damaturu' },
  { state: 'Zamfara State', lga: 'Gusau' },
  { state: 'Abuja FCT', lga: 'Maitama / Wuse II / Asokoro' },
  { state: 'Abuja FCT', lga: 'Gwarinpa / Utako / Jabi' },
];

export default function StateLgaPicker({ selected, onClose, onSelectState }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const [query, setQuery] = useState('');

  // Locations provide search aliases. Each state is a single choice.
  const term = query.trim().toLowerCase();
  const states = [...new Set(ALL_NIGERIAN_STATES
    .filter(({ state, lga }) => (state + ' ' + lga).toLowerCase().includes(term))
    .map(location => location.state))];

  return (
    <View style={styles.container} accessibilityViewIsModal>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Back to address" accessibilityRole="button" onPress={onClose} style={styles.closeBtn}>
          <Ionicons name="chevron-back" size={24} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
        <Text accessibilityRole="header" style={styles.headerTitle}>Select state or FCT</Text>
        <View style={{ width: 44 }} />
      </View>
      <View style={styles.searchBox}>
        <Ionicons name="search-outline" size={18} color={COLORS.textSecondary} />
        <TextInput accessibilityLabel="Search states or cities"
          style={styles.input}
          placeholder="Search states or cities"
          placeholderTextColor={COLORS.textMuted}
          value={query}
          onChangeText={setQuery}
          autoCorrect={false}
          returnKeyType="search"
        />
      </View>
      <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" contentContainerStyle={styles.scrollContent}>
        {!states.length && <Text style={styles.countLabel}>No matches. Try a state name or FCT.</Text>}
        {states.map(state => (
          <TouchableOpacity key={state} accessibilityRole="radio" accessibilityState={{ checked: state === selected }}
            style={styles.locationRow} onPress={() => onSelectState(state)}>
            <Text style={styles.stateText}>{state}</Text>
            {state === selected && <Ionicons name="checkmark" size={22} color={COLORS.emeraldPrimary} />}
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  header:UI.topBar,
  headerTitle:UI.topTitle,
  closeBtn:UI.iconButton,
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.cardBg,
    margin: 16,
    paddingHorizontal: 14,
    height: 46,
    borderRadius: 23,
    borderWidth: 1,
    borderColor: COLORS.border,
    gap: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: COLORS.textPrimary,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  countLabel: {
    fontSize: 12,
    fontFamily: FONT.semi,
    color: COLORS.textMuted,
    marginBottom: 8,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    gap: 12,
  },
  stateText: {
    flex: 1,
    fontSize: 15,
    fontFamily: FONT.semi,
    color: COLORS.textPrimary,
  },
}));
