import { themedSheet, useTheme } from '../../theme/Theme';
import Modal from '../../components/AppModal';
import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';


const SORT_OPTIONS = [
  { id: 'recommended', label: 'Recommended', detail: 'Featured picks and fresh listings' },
  { id: 'newest', label: 'New arrivals', detail: 'Recently added products first' },
  { id: 'best-selling', label: 'Top selling items', detail: 'Based on paid marketplace orders' },
  { id: 'top-sellers', label: 'Top sellers', detail: 'Merchants ranked by paid item sales' },
  { id: 'price-low', label: 'Price: low to high' },
  { id: 'price-high', label: 'Price: high to low' },
];

export default function CategorySortSheet({ visible, selected, hasSales, onSelect, onClose }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  return (
    <Modal visible={visible} transparent animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.root}>
        <Pressable accessibilityRole="button" accessibilityLabel="Close sort options" style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <Text accessibilityRole="header" style={styles.title}>Sort products</Text>
            <TouchableOpacity accessibilityRole="button" accessibilityLabel="Close sort options" onPress={onClose} style={styles.closeButton}>
              <Ionicons name="close" size={22} color={COLORS.textPrimary} />
            </TouchableOpacity>
          </View>
          {SORT_OPTIONS.filter(option => hasSales || !['best-selling', 'top-sellers'].includes(option.id)).map(option => {
            const active = selected === option.id;
            return (
              <TouchableOpacity
                key={option.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: active }}
                onPress={() => onSelect(option.id)}
                style={styles.option}
              >
                <View style={styles.optionCopy}>
                  <Text style={[styles.optionLabel, active && styles.activeLabel]}>{option.label}</Text>
                  {option.detail ? <Text style={styles.optionDetail}>{option.detail}</Text> : null}
                </View>
                <View style={[styles.radio, active && styles.radioActive]}>
                  {active ? <View style={styles.radioDot} /> : null}
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
    </Modal>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  root: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(9, 20, 16, 0.38)' },
  sheet: { backgroundColor: COLORS.surface, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 9, paddingBottom: 28 },
  handle: { width: 38, height: 4, borderRadius: 2, backgroundColor: COLORS.borderLight, alignSelf: 'center', marginBottom: 11 },
  header: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.borderLight, marginBottom: 3 },
  title: { fontSize: 18, fontFamily: 'PlusJakartaSans-Bold', color: COLORS.textPrimary },
  closeButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  option: { minHeight: 58, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: COLORS.background },
  optionCopy: { flex: 1, paddingVertical: 9 },
  optionLabel: { fontSize: 14, fontFamily: 'PlusJakartaSans-SemiBold', color: COLORS.textPrimary },
  activeLabel: { color: COLORS.emeraldPrimary },
  optionDetail: { marginTop: 2, fontSize: 12, fontFamily: 'PlusJakartaSans-Regular', color: COLORS.textSecondary },
  radio: { width: 21, height: 21, borderRadius: 11, borderWidth: 1.5, borderColor: '#A9ADA6', alignItems: 'center', justifyContent: 'center', marginLeft: 14 },
  radioActive: { borderColor: COLORS.emeraldPrimary },
  radioDot: { width: 11, height: 11, borderRadius: 6, backgroundColor: COLORS.brand },
}));
