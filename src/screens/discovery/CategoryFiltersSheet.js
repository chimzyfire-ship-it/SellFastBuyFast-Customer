import { themedSheet, useTheme } from '../../theme/Theme';
import Modal from '../../components/AppModal';
import React, { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';


const EMPTY_FILTERS = {
  categoryChoice: 'all',
  brand: '',
  color: '',
  minPriceNaira: '',
  maxPriceNaira: '',
  discounted: false,
  stock: 'all',
};

export default function CategoryFiltersSheet({
  visible,
  value,
  options = {},
  categoryTitle = 'Category',
  categoryOptions = [],
  onClose,
  onApply,
}) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const [draft, setDraft] = useState(value || EMPTY_FILTERS);

  const categoryChoice = value?.categoryChoice;
  const brand = value?.brand;
  const color = value?.color;
  const minPriceNaira = value?.minPriceNaira;
  const maxPriceNaira = value?.maxPriceNaira;
  const discounted = value?.discounted;
  const stock = value?.stock;
  useEffect(() => {
    if (visible) {
      setDraft({
        ...EMPTY_FILTERS,
        categoryChoice: categoryChoice || 'all',
        brand: brand || '',
        color: color || '',
        minPriceNaira: minPriceNaira || '',
        maxPriceNaira: maxPriceNaira || '',
        discounted: Boolean(discounted),
        stock: stock || 'all',
      });
    }
  }, [visible, categoryChoice, brand, color, minPriceNaira, maxPriceNaira, discounted, stock]);

  const update = (key, next) => setDraft(current => ({ ...current, [key]: next }));
  const reset = () => setDraft(EMPTY_FILTERS);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="fullScreen" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={styles.header}>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close filters" onPress={onClose} style={styles.headerButton}>
              <Ionicons name="close" size={23} color={COLORS.textPrimary} />
            </TouchableOpacity>
            <Text accessibilityRole="header" style={styles.title}>Filters</Text>
            <TouchableOpacity accessibilityRole="button" onPress={reset} style={styles.resetButton}>
              <Text style={styles.resetText}>Reset</Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <FilterSection title={categoryTitle}>
              <ChoiceWrap
                items={categoryOptions}
                selected={draft.categoryChoice}
                onSelect={item => update('categoryChoice', item.value)}
              />
            </FilterSection>

            {!!options.brands?.length && <FilterSection title="Brand">
              <ChoiceWrap
                items={options.brands.map(item => ({ value: item, label: item }))}
                selected={draft.brand}
                onSelect={item => update('brand', draft.brand === item.value ? '' : item.value)}
              />
            </FilterSection>}

            {!!options.colors?.length && <FilterSection title="Colour">
              <ChoiceWrap
                items={options.colors.map(item => ({ value: item, label: item }))}
                selected={draft.color}
                onSelect={item => update('color', draft.color === item.value ? '' : item.value)}
              />
            </FilterSection>}

            <FilterSection title="Price range" hint="Prices are in Nigerian naira (₦).">
              <View style={styles.priceRow}>
                <PriceInput label="Minimum" value={draft.minPriceNaira} onChangeText={text => update('minPriceNaira', text)} />
                <View style={styles.priceDash} />
                <PriceInput label="Maximum" value={draft.maxPriceNaira} onChangeText={text => update('maxPriceNaira', text)} />
              </View>
            </FilterSection>

            {options.hasDiscount && <FilterSection title="Offers">
              <ChoiceWrap
                items={[{ value: 'discounted', label: 'Discounted products' }]}
                selected={draft.discounted ? 'discounted' : ''}
                onSelect={() => update('discounted', !draft.discounted)}
              />
            </FilterSection>}

            <FilterSection title="Availability">
              <ChoiceWrap
                items={[
                  { value: 'all', label: 'All products' },
                  { value: 'in-stock', label: 'In stock' },
                  { value: 'out-of-stock', label: 'Out of stock' },
                ]}
                selected={draft.stock}
                onSelect={item => update('stock', item.value)}
              />
            </FilterSection>
          </ScrollView>

          <View style={styles.footer}>
            <TouchableOpacity accessibilityRole="button" style={styles.applyButton} onPress={() => onApply(draft)} activeOpacity={0.82}>
              <Text style={styles.applyLabel}>Show products</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </Modal>
  );
}

function FilterSection({ title, hint, children }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      {children}
    </View>
  );
}

function ChoiceWrap({ items, selected, onSelect }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  return (
    <View style={styles.choices}>
      {items.map(item => {
        const active = selected === item.value;
        return (
          <TouchableOpacity
            key={item.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: active }}
            onPress={() => onSelect(item)}
            style={[styles.choice, active && styles.choiceActive]}
          >
            <Text style={[styles.choiceText, active && styles.choiceTextActive]} numberOfLines={1}>{item.label}</Text>
            {active ? <Ionicons name="checkmark" size={15} color={COLORS.emeraldPrimary} /> : null}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function PriceInput({ label, value, onChangeText }) {
  const styles = useStyles();
  return (
    <View style={styles.priceField}>
      <Text style={styles.priceLabel}>{label}</Text>
      <View style={styles.priceInputWrap}>
        <Text style={styles.currency}>₦</Text>
        <TextInput
          accessibilityLabel={`${label} price in naira`}
          style={styles.priceInput}
          value={value}
          onChangeText={text => onChangeText(text.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1'))}
          keyboardType="decimal-pad"
          placeholder="0"
          placeholderTextColor="#969A93"
          maxLength={12}
        />
      </View>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.surface },
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, backgroundColor: COLORS.surface, borderBottomWidth: 1, borderBottomColor: COLORS.borderLight },
  headerButton: { width: 44, height: 44, alignItems: 'flex-start', justifyContent: 'center' },
  title: { fontSize: 18, fontFamily: 'PlusJakartaSans-Bold', color: COLORS.textPrimary },
  resetButton: { minWidth: 52, minHeight: 44, alignItems: 'flex-end', justifyContent: 'center' },
  resetText: { fontSize: 13, fontFamily: 'PlusJakartaSans-Bold', color: COLORS.emeraldPrimary },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 18, paddingBottom: 32 },
  section: { paddingTop: 21, paddingBottom: 18, borderBottomWidth: 1, borderBottomColor: COLORS.background },
  sectionTitle: { fontSize: 15, fontFamily: 'PlusJakartaSans-Bold', color: COLORS.textPrimary, marginBottom: 11 },
  hint: { fontSize: 12, fontFamily: 'PlusJakartaSans-Regular', color: COLORS.textSecondary, marginTop: -5, marginBottom: 10 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: { minHeight: 44, maxWidth: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 5, paddingHorizontal: 12, borderRadius: 8, backgroundColor: COLORS.surface, borderWidth: 1, borderColor: COLORS.borderLight },
  choiceActive: { backgroundColor: COLORS.emeraldSubtle, borderColor: COLORS.emeraldPrimary },
  choiceText: { maxWidth: 210, fontSize: 12, fontFamily: 'PlusJakartaSans-Medium', color: COLORS.textPrimary },
  choiceTextActive: { color: COLORS.emeraldPrimary, fontFamily: 'PlusJakartaSans-Bold' },
  priceRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 12 },
  priceField: { flex: 1 },
  priceLabel: { marginBottom: 6, fontSize: 12, fontFamily: 'PlusJakartaSans-Medium', color: COLORS.textSecondary },
  priceInputWrap: { height: 46, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, borderRadius: 8, borderWidth: 1, borderColor: COLORS.borderLight, backgroundColor: COLORS.surface },
  currency: { marginRight: 8, fontSize: 13, fontFamily: 'PlusJakartaSans-Bold', color: COLORS.textSecondary },
  priceInput: { flex: 1, height: 44, padding: 0, fontSize: 14, fontFamily: 'PlusJakartaSans-Medium', color: COLORS.textPrimary },
  priceDash: { width: 12, height: 1, backgroundColor: '#B4B7B0', marginBottom: 22 },
  footer: { paddingHorizontal: 18, paddingTop: 12, paddingBottom: Platform.OS === 'ios' ? 8 : 12, borderTopWidth: 1, borderTopColor: COLORS.borderLight, backgroundColor: COLORS.surface },
  applyButton: { minHeight: 50, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.brand },
  applyLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans-Bold', color: COLORS.white },
}));
