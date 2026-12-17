import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  SafeAreaView,
  ScrollView,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function CreateSupportTicketScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { createSupportTicket, orders } = useApp();
  const { currentRoute, goBack, navigate } = useNavigation();

  const orderId = currentRoute.params?.orderId;
  const order = orders.find((o) => o.id === orderId);

  const topic = currentRoute.params?.topic;
  const [category, setCategory] = useState(topic === 'selling' ? 'Merchant inquiry' : topic === 'privacy' ? 'Other questions' : 'Delivery issue');
  const [subject, setSubject] = useState(topic === 'selling' ? 'Selling on SellFastBuyFast' : topic === 'privacy' ? 'Account data request' : '');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const CATEGORIES = [
    'Delivery issue',
    'Payment issue',
    'Merchant inquiry',
    'Packaging / Quality',
    'Other questions',
  ];

  const handleSubmit = async () => {
    if (!subject.trim() || !message.trim() || isSubmitting) return;
    setIsSubmitting(true);
    try {
      const newTicket = await createSupportTicket(orderId, subject.trim(), category, message.trim());
      navigate('support-ticket', { ticketId: newTicket.id });
    } catch {
      // AppContext shows a recoverable error toast.
    } finally {
      setIsSubmitting(false);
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

        <Text accessibilityRole="header" style={styles.headerTitle}>New Support Ticket</Text>

        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Order Reference Hero Card */}
        <View style={styles.orderCard}>
          <View style={styles.orderIconCircle}>
            <Ionicons name="headset-outline" size={20} color={COLORS.goldAccent} />
          </View>
          <View style={styles.orderTextCol}>
            <Text style={styles.orderKicker}>{orderId ? 'ORDER' : 'SUPPORT'}</Text>
            <Text style={styles.orderIdText}>{orderId || 'General support request'}</Text>
            {order?.merchantName && (
              <Text style={styles.merchantSub}>Merchant: {order.merchantName}</Text>
            )}
          </View>

        </View>

        {/* Section Header */}
        <View style={styles.titleSection}>
          <Text style={styles.titleText}>How can we assist you?</Text>
          <Text style={styles.titleSub}>
            Send the details to our support team. Replies will appear in this ticket.
          </Text>
        </View>

        {/* Category Selector */}
        <View style={styles.formSection}>
          <Text style={styles.formLabel}>Select Issue Category</Text>
          <View style={styles.categoryWrap}>
            {CATEGORIES.map((c, idx) => {
              const isActive = category === c;
              return (
                <TouchableOpacity
                  key={idx}
                  style={[styles.catPill, isActive && styles.catPillActive]}
                  onPress={() => setCategory(c)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.catText, isActive && styles.catTextActive]}>
                    {c}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        {/* Subject Input */}
        <View style={styles.formSection}>
          <Text style={styles.formLabel}>Subject</Text>
          <TextInput accessibilityLabel="Subject"
            style={styles.input}
            placeholder="e.g. Courier contact / Driver delivery time"
            placeholderTextColor={COLORS.textMuted}
            value={subject}
            onChangeText={setSubject}
          />
        </View>

        {/* Message Details Input */}
        <View style={styles.formSection}>
          <Text style={styles.formLabel}>Message Details</Text>
          <TextInput accessibilityLabel="Your message"
            style={styles.textArea}
            multiline
            numberOfLines={5}
            placeholder="Please provide details about your inquiry so we can resolve it immediately..."
            placeholderTextColor={COLORS.textMuted}
            value={message}
            onChangeText={setMessage}
          />
        </View>

        {/* Submit Action */}
        <TouchableOpacity
          style={[
            styles.submitBtn,
            (!subject.trim() || !message.trim() || isSubmitting) && styles.submitBtnDisabled,
          ]}
          activeOpacity={0.88}
          onPress={handleSubmit}
          disabled={!subject.trim() || !message.trim() || isSubmitting}
          accessibilityRole="button"
          accessibilityState={{ disabled: !subject.trim() || !message.trim() || isSubmitting, busy: isSubmitting }}
        >
          {isSubmitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <>
              <Text style={styles.submitBtnText}>Submit Support Ticket</Text>
              <View style={styles.btnIconBadge}>
                <Ionicons name="arrow-forward" size={13} color={COLORS.emeraldPrimary} />
              </View>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>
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
    gap: 16,
  },
  orderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  orderIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orderTextCol: {
    flex: 1,
  },
  orderKicker: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 0.8,
  },
  orderIdText: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    marginTop: 1,
  },
  merchantSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    marginTop: 1,
  },
  titleSection: {
    marginTop: 2,
    marginBottom: 4,
  },
  titleText: {
    fontSize: 20,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
  },
  titleSub: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 3,
  },
  formSection: {
    gap: 8,
  },
  formLabel: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  categoryWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  catPill: {
    minHeight:44, justifyContent:'center',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  catPillActive: {
    backgroundColor: COLORS.brand,
    borderColor: COLORS.emeraldPrimary,
  },
  catText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  catTextActive: {
    color: '#FFFFFF',
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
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
  textArea: {
    backgroundColor: COLORS.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textPrimary,
    textAlignVertical: 'top',
    height: 120,
  },
  submitBtn: {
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
    marginTop: 8,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  submitBtnText: {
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
