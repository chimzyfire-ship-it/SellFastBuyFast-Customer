import { themedSheet, useTheme } from '../../theme/Theme';
import AppModal from '../../components/AppModal';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Keyboard,
  SafeAreaView,
  TextInput,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';
import StateLgaPicker from '../../components/StateLgaPicker';

export default function AddressBookScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { addresses, setDefaultAddress, addAddress, setSelectedAddressId } = useApp();
  const { goBack, currentRoute } = useNavigation();
  const fromCheckout = Boolean(currentRoute.params?.fromCheckout);

  const [isAddModalOpen, setIsAddModalOpen] = useState(fromCheckout);
  const [isPickerOpen, setIsPickerOpen] = useState(false);

  const [title, setTitle] = useState('');
  const [recipient, setRecipient] = useState('');
  const [phone, setPhone] = useState('');
  const [street, setStreet] = useState('');
  const [stateName, setStateName] = useState('');
  const [city, setCity] = useState('');
  const [landmark, setLandmark] = useState('');
  const [formError, setFormError] = useState('');

  const closePicker = () => {
    Keyboard.dismiss();
    setIsPickerOpen(false);
  };

  const closeForm = () => {
    setIsAddModalOpen(false);
    if (fromCheckout) goBack();
  };

  const handleSave = () => {
    if (street.trim().length < 5 || recipient.trim().length < 2 || !/^(?:0|\+?234)[789]\d{9}$/.test(phone.replace(/[\s()-]/g, '')) || !stateName || city.trim().length < 2) {
      setFormError('Enter the recipient name, phone, street, city or LGA, and state.');
      return;
    }
    setFormError('');
    const id = addAddress({
      title: title || 'Home',
      recipient,
      phone: phone.replace(/[\s()-]/g, ''),
      landmark: landmark.trim(),
      street,
      city: city.trim(),
      state: stateName,
      isDefault: false,
    }, {notify:!fromCheckout});
    setIsAddModalOpen(false);
    setTitle('');
    setRecipient('');
    setPhone('');
    setStreet('');
    setLandmark('');
    setCity('');
    setStateName('');
    if (fromCheckout) {
      setSelectedAddressId(id);
      goBack();
    }
  };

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

        <Text accessibilityRole="header" style={styles.headerTitle}>Delivery Addresses</Text>

        <TouchableOpacity accessibilityLabel="Add address" accessibilityRole="button"
          style={styles.headerIconBtn}
          onPress={() => setIsAddModalOpen(true)}
          activeOpacity={0.75}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="add" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subTitle}>Select your primary delivery destination</Text>

        {addresses.map((item) => {
          const isSelected = item.isDefault;
          return (
            <TouchableOpacity
              key={item.id}
              accessibilityRole="radio" accessibilityState={{checked:isSelected}}
              style={[
                styles.addressCard,
                isSelected && styles.addressCardDefault,
              ]}
              onPress={() => setDefaultAddress(item.id)}
              activeOpacity={0.85}
            >
              <View style={styles.cardHeader}>
                <View style={styles.titleRow}>
                  <View
                    style={[
                      styles.radioCircle,
                      isSelected && styles.radioCircleActive,
                    ]}
                  >
                    {isSelected && <View style={styles.radioInnerDot} />}
                  </View>
                  <Text style={styles.addressTitle}>{item.title}</Text>
                </View>

                {isSelected && (
                  <View style={styles.defaultBadge}>
                    <Text style={styles.defaultBadgeText}>DEFAULT</Text>
                  </View>
                )}
              </View>

              <View style={styles.cardBody}>
                <View style={styles.recipientRow}>
                  <Ionicons name="person-outline" size={14} color={COLORS.textSecondary} />
                  <Text style={styles.recipientText}>{item.recipient}</Text>
                  <Text style={styles.phoneText}>• {item.phone}</Text>
                </View>

                <View style={styles.locationRow}>
                  <Ionicons name="location-outline" size={14} color={COLORS.textSecondary} />
                  <Text style={styles.streetText}>{item.street}, {item.city}, {item.state}</Text>
                </View>
              </View>
            </TouchableOpacity>
          );
        })}

        {/* Add Address CTA Card */}
        <TouchableOpacity
          style={styles.addCardBtn}
          activeOpacity={0.8}
          onPress={() => setIsAddModalOpen(true)}
        >
          <View style={styles.addIconCircle}>
            <Ionicons name="add" size={18} color={COLORS.emeraldPrimary} />
          </View>
          <Text style={styles.addCardText}>Add New Delivery Address</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Add Address Slide-Up Modal */}
      <AppModal onRequestClose={isPickerOpen ? closePicker : closeForm} visible={isAddModalOpen} animationType="slide">
        <SafeAreaView style={styles.modalSafeArea}>
          {isPickerOpen ? (
            <StateLgaPicker
              selected={stateName}
              onClose={closePicker}
              onSelectState={state => {
                setStateName(state);
                closePicker();
              }}
            />
          ) : (
            <>
              <View style={styles.modalHeader}>
                <TouchableOpacity accessibilityLabel="Close" accessibilityRole="button"
                  style={styles.headerIconBtn}
                  onPress={closeForm}
                >
                  <Ionicons name="close" size={22} color={COLORS.emeraldPrimary} />
                </TouchableOpacity>
                <Text style={styles.modalTitle}>Add Delivery Address</Text>
                <TouchableOpacity onPress={handleSave} style={styles.saveBtn}>
                  <Text style={styles.saveText}>Save</Text>
                </TouchableOpacity>
              </View>

              <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.modalScrollContent}
                showsVerticalScrollIndicator={false}
              >
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Address Label</Text>
                  <TextInput accessibilityLabel="Address label"
                    style={styles.input}
                    value={title}
                    onChangeText={setTitle}
                    placeholder="e.g. Home, Office, Work Studio"
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Recipient Full Name</Text>
                  <TextInput accessibilityLabel="Recipient name"
                    style={styles.input}
                    value={recipient}
                    onChangeText={setRecipient}
                    placeholder="e.g. Amina Bello"
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Phone Number</Text>
                  <TextInput accessibilityLabel="Phone number"
                    style={styles.input}
                    value={phone}
                    onChangeText={setPhone}
                    placeholder="+234 803 123 4567"
                    placeholderTextColor={COLORS.textMuted}
                    keyboardType="phone-pad"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>State or FCT</Text>
                  <TouchableOpacity
                    style={styles.pickerTrigger}
                    accessibilityRole="button"
                    accessibilityLabel={stateName ? `Change state, ${stateName}` : 'Select state'}
                    onPress={() => {
                      Keyboard.dismiss();
                      setIsPickerOpen(true);
                    }}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="location" size={18} color={COLORS.emeraldPrimary} />
                    <Text style={styles.pickerTriggerText}>{stateName || 'Select state'}</Text>
                    <Ionicons name="chevron-down" size={16} color={COLORS.textSecondary} />
                  </TouchableOpacity>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Street Address & House Number</Text>
                  <TextInput accessibilityLabel="Street address"
                    style={styles.input}
                    value={street}
                    onChangeText={setStreet}
                    placeholder="e.g. 14b Admiralty Way"
                    placeholderTextColor={COLORS.textMuted}
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>City or LGA</Text>
                  <TextInput accessibilityLabel="City" style={styles.input} value={city} onChangeText={setCity} placeholder="e.g. Ikeja" />
                </View>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Nearby landmark (optional)</Text>
                  <TextInput accessibilityLabel="Nearby landmark" style={styles.input} value={landmark} maxLength={240} onChangeText={setLandmark} placeholder="e.g. Opposite the post office" />
                </View>
                {!!formError && <Text accessibilityRole="alert" style={[styles.label, {color: COLORS.badgeRed}]}>{formError}</Text>}
                <TouchableOpacity
                  style={styles.saveSubmitBtn}
                  activeOpacity={0.88}
                  onPress={handleSave}
                >
                  <Text style={styles.saveSubmitText}>Save Delivery Address</Text>
                </TouchableOpacity>
              </ScrollView>
            </>
          )}
        </SafeAreaView>
      </AppModal>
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
    padding: 18,
    paddingBottom: 110,
    gap: 12,
  },
  subTitle: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    marginBottom: 4,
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
  addressCardDefault: {
    borderColor: COLORS.emeraldPrimary,
    borderWidth: 1.5,
    backgroundColor: COLORS.surface,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radioCircle: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.borderLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioCircleActive: {
    borderColor: COLORS.emeraldPrimary,
  },
  radioInnerDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: COLORS.brand,
  },
  addressTitle: {
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  defaultBadge: {
    backgroundColor: COLORS.brand,
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  defaultBadgeText: {
    color: COLORS.goldDark,
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',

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
  recipientText: {
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.textPrimary,
  },
  phoneText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 2,
  },
  streetText: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    flex: 1,
    lineHeight: 18,
  },
  addCardBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COLORS.surface,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: COLORS.goldAccent,
    marginTop: 6,
  },
  addIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: COLORS.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addCardText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  modalSafeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  modalHeader:UI.topBar,
  modalTitle:UI.topTitle,
  saveBtn:{minWidth:44,minHeight:44,justifyContent:'center'},
  saveText: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  modalScrollContent: {
    padding: 20,
    gap: 16,
  },
  inputGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  input: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textPrimary,
  },
  pickerTrigger: {
    height: 48,
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pickerTriggerText: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textPrimary,
  },
  saveSubmitBtn: {
    backgroundColor: COLORS.brand,
    height: 52,
    borderRadius: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  saveSubmitText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontFamily: 'PlusJakartaSans-Bold',
  },
}));
