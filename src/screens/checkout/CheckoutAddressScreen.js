import { themedSheet, useTheme } from '../../theme/Theme';
import CheckoutSteps from '../../components/CheckoutSteps';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function CheckoutAddressScreen() {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { addresses, selectedAddressId, setSelectedAddressId } = useApp();
  const { navigate, goBack } = useNavigation();

  return (
    <SafeAreaView style={styles.container}>
      {/* Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" accessibilityRole="button"
          style={styles.headerIconBtn}
          onPress={goBack}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>

        <Text accessibilityRole="header" style={styles.headerTitle}>Delivery Address</Text>

        <View style={{ width: 44 }} />
      </View>

      {/* Centered Stepper Progress Indicator */}
      <CheckoutSteps step={1}/>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Editorial Section Title */}
        <View style={styles.titleSection}>
          <Text style={styles.titleText}>Where should we deliver?</Text>
          <Text style={styles.titleSub}>{addresses.length ? 'Choose a saved address or add a new one.' : 'Add an address to check delivery options and fees.'}</Text>
        </View>

        {!addresses.length && <View style={{...UI.surface, alignItems:'center', padding:28, gap:12}}>
          <Ionicons name="location-outline" size={36} color={COLORS.emeraldPrimary}/>
          <Text style={UI.heading}>No saved addresses</Text>
          <Text style={[UI.body,{textAlign:'center'}]}>Include your street, state, city or LGA and a nearby landmark to help the courier find you.</Text>
        </View>}
        <View style={styles.addressesList}>
          {addresses.map((item) => {
            const isSelected = selectedAddressId === item.id;

            return (
              <TouchableOpacity
                key={item.id}
                accessibilityRole="radio"
                accessibilityState={{checked: isSelected}}
                style={[
                  styles.addressCard,
                  isSelected && styles.addressCardSelected,
                ]}
                onPress={() => setSelectedAddressId(item.id)}
                activeOpacity={0.85}
              >
                <View style={styles.cardHeader}>
                  <View style={styles.radioRow}>
                    <View style={[styles.radioCircle, isSelected && styles.radioCircleActive]}>
                      {isSelected && <View style={styles.radioDot} />}
                    </View>
                    <Text style={[styles.cardTitle, isSelected && styles.cardTitleActive]}>
                      {item.title}
                    </Text>
                  </View>

                  {item.isDefault && (
                    <View style={styles.defaultPill}>
                      <Text style={styles.defaultPillText}>DEFAULT</Text>
                    </View>
                  )}
                </View>

                <View style={styles.cardBody}>
                  <View style={styles.recipientRow}>
                    <Ionicons name="person-outline" size={14} color={COLORS.textSecondary} />
                    <Text style={styles.recipientName}>{item.recipient}</Text>
                    <Text style={styles.recipientPhone}>• {item.phone}</Text>
                  </View>

                  <View style={styles.locationRow}>
                    <Ionicons name="location-outline" size={14} color={COLORS.textSecondary} style={styles.locIcon} />
                    <Text style={styles.addressStreet}>{item.street}, {item.city}, {item.state}</Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {addresses.length>0 && <TouchableOpacity
          style={styles.newAddressBtn}
          activeOpacity={0.8}
          onPress={() => navigate('account-addresses', { fromCheckout: true })}
        >
          <View style={styles.plusIconCircle}>
            <Ionicons name="add" size={18} color={COLORS.emeraldPrimary} />
          </View>
          <Text style={styles.newAddressText}>Add delivery address</Text>
        </TouchableOpacity>}
      </ScrollView>

      {/* Sticky Bottom Action */}
      <View style={styles.bottomBar}>
        <TouchableOpacity
          style={styles.continueBtn}
          activeOpacity={0.88}
          onPress={() => addresses.some(a => a.id === selectedAddressId) ? navigate('checkout-delivery') : navigate('account-addresses', { fromCheckout: true })}
        >
          <Text style={styles.continueBtnText}>{addresses.length ? 'Continue to delivery' : 'Add delivery address'}</Text>
          <View style={styles.btnIconBadge}>
            <Ionicons name="arrow-forward" size={14} color={COLORS.emeraldPrimary} />
          </View>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: 'transparent',
  },
  header: UI.topBar,
  headerIconBtn: UI.iconButton,
  headerTitle: UI.topTitle,
  scrollContent: {
    padding: 20,
    paddingBottom: 24,
  },
  titleSection: {
    marginBottom: 16,
  },
  titleText: {
    fontSize: 22,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
    letterSpacing: -0.3,
  },
  titleSub: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  addressesList: {
    gap: 12,
  },
  addressCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  addressCardSelected: {
    borderColor: COLORS.emeraldPrimary,
    borderWidth: 1.5,
    shadowColor: COLORS.emeraldPrimary,
    shadowOpacity: 0.08,
    shadowRadius: 10,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: '#C5C1B6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: COLORS.emeraldPrimary,
  },
  radioDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.brand,
  },
  cardTitle: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  cardTitleActive: {
    color: COLORS.emeraldPrimary,
  },
  defaultPill: {
    backgroundColor: COLORS.warmSurface,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  defaultPillText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 0.8,
  },
  cardBody: {
    paddingLeft: 30,
    gap: 4,
  },
  recipientRow: {
    flexWrap: 'wrap',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  recipientName: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: COLORS.textPrimary,
  },
  recipientPhone: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 2,
  },
  locIcon: {
    marginTop: 2,
  },
  addressStreet: {
    flex: 1,
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    lineHeight: 18,
  },
  newAddressBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    borderStyle: 'dashed',
    marginTop: 14,
  },
  plusIconCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newAddressText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  bottomBar: {
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 10,
  },
  continueBtn: {
    backgroundColor: COLORS.brand,
    height: 52,
    borderRadius: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  continueBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
  btnIconBadge: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: COLORS.goldAccent,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));
