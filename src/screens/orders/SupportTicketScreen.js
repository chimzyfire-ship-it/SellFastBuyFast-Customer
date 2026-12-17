import { themedSheet, useTheme } from '../../theme/Theme';
import React, { useState } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  TextInput,
  SafeAreaView,
  KeyboardAvoidingView,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function SupportTicketScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { tickets, addMessageToTicket, isLoadingCustomerCare, refreshCustomerCare } = useApp();
  const { currentRoute, goBack } = useNavigation();

  const ticketId = currentRoute.params?.ticketId;
  const ticket = tickets.find((t) => t.id === ticketId);

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);

  const handleSend = async () => {
    if (!ticket || !input.trim() || isSending) return;
    setIsSending(true);
    try {
      await addMessageToTicket(ticket.id, input.trim());
      setInput('');
    } catch {
      // AppContext shows a recoverable error toast and preserves the draft.
    } finally {
      setIsSending(false);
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

        <View style={styles.headerCenter}>
          <Text accessibilityRole="header" style={styles.headerTitle}>{ticket ? `Ticket #${ticket.id}` : 'Support Ticket'}</Text>
          <Text style={styles.headerSub}>{ticket?.orderId ? `Order #${ticket.orderId}` : 'Customer Support'}</Text>
        </View>

        <View style={styles.statusPill}>
          <Text style={styles.statusPillText}>{ticket?.status || 'Unavailable'}</Text>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Ticket Topic Card */}
          {ticket ? <View style={styles.topicCard}>
            <View style={styles.topicHeader}>
              <View style={styles.topicIconWrap}>
                <Ionicons name="chatbubbles-outline" size={16} color={COLORS.emeraldPrimary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.topicCategoryKicker}>{ticket.category?.toUpperCase() || 'SUPPORT'}</Text>
                <Text style={styles.topicSubject}>{ticket.subject}</Text>
              </View>
            </View>
          </View> : isLoadingCustomerCare ? (
            <View style={styles.topicCard}>
              <ActivityIndicator color={COLORS.emeraldPrimary} />
              <Text style={styles.headerSub}>Loading ticket…</Text>
            </View>
          ) : (
            <View style={styles.topicCard}>
              <Text style={styles.topicSubject}>Ticket unavailable</Text>
              <Text style={styles.headerSub}>Refresh your account data or return to the previous screen.</Text>
              <TouchableOpacity
                style={styles.ticketRefreshButton}
                onPress={() => refreshCustomerCare().catch(() => {})}
                accessibilityRole="button"
              >
                <Text style={styles.ticketRefreshText}>Refresh</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Conversation Thread */}
          <View style={styles.threadList}>
            {ticket?.messages?.map((m) => {
              const isUser = m.sender === 'user';
              return (
                <View
                  key={m.id}
                  style={[
                    styles.msgBubble,
                    isUser ? styles.userBubble : styles.agentBubble,
                  ]}
                >
                  {!isUser && (
                    <View style={styles.agentHeaderRow}>
                      <View style={styles.agentAvatarCircle}>
                        <Ionicons name="sparkles" size={10} color={COLORS.goldAccent} />
                      </View>
                      <Text style={styles.agentName}>
                        {m.agentName || 'SellFastBuyFast support'}
                      </Text>
                    </View>
                  )}

                  <Text
                    style={[
                      styles.msgText,
                      isUser ? styles.userMsgText : styles.agentMsgText,
                    ]}
                  >
                    {m.text}
                  </Text>

                  <Text
                    style={[
                      styles.timeText,
                      isUser ? styles.userTimeText : styles.agentTimeText,
                    ]}
                  >
                    {m.time}
                  </Text>
                </View>
              );
            })}
          </View>
        </ScrollView>

        {/* Input Bar */}
        <View style={styles.inputBar}>
          <TextInput accessibilityLabel="Your reply"
            style={styles.textInput}
            placeholder="Write a reply…"
            placeholderTextColor={COLORS.textMuted}
            value={input}
            onChangeText={setInput}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendBtn, (!input.trim() || isSending) && styles.sendBtnDisabled]}
            activeOpacity={0.85}
            onPress={handleSend}
            disabled={!ticket || !input.trim() || isSending}
            accessibilityRole="button"
            accessibilityLabel="Send support message"
            accessibilityState={{ disabled: !ticket || !input.trim() || isSending, busy: isSending }}
          >
            {isSending
              ? <ActivityIndicator size="small" color="#FFFFFF" />
              : <Ionicons name="arrow-up" size={18} color="#FFFFFF" />}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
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
  headerCenter: {
    flexShrink: 1,
    alignItems: 'center',
  },
  headerTitle: UI.topTitle,
  headerSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
  },
  statusPill: {
    backgroundColor: COLORS.warmSurface,
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  statusPillText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.successGreen,
  },
  scrollContent: {
    padding: 18,
    paddingBottom: 24,
    gap: 14,
  },
  topicCard: {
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
  topicHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  ticketRefreshButton: {
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  ticketRefreshText: {
    color: COLORS.white,
    fontFamily: FONT.bold, fontSize: 13,
  },
  topicIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topicCategoryKicker: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-ExtraBold',
    color: COLORS.goldDark,
    letterSpacing: 0.8,
  },
  topicSubject: {
    fontSize: 14,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
    marginTop: 2,
  },
  threadList: {
    gap: 12,
  },
  msgBubble: {
    maxWidth: '82%',
    padding: 14,
    borderRadius: 18,
  },
  userBubble: {
    alignSelf: 'flex-end',
    backgroundColor: COLORS.brand,
    borderBottomRightRadius: 4,
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 2,
  },
  agentBubble: {
    alignSelf: 'flex-start',
    backgroundColor: COLORS.surface,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  agentHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 6,
  },
  agentAvatarCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: COLORS.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  agentName: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.goldDark,
  },
  msgText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    lineHeight: 19,
  },
  userMsgText: {
    color: '#FFFFFF',
  },
  agentMsgText: {
    color: COLORS.textPrimary,
  },
  timeText: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    marginTop: 6,
    alignSelf: 'flex-end',
  },
  userTimeText: {
    color: 'rgba(255, 255, 255, 0.7)',
  },
  agentTimeText: {
    color: COLORS.textMuted,
  },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderLight,
    gap: 10,
  },
  textInput: {
    flex: 1,
    minHeight: 44,
    maxHeight: 90,
    backgroundColor: COLORS.cardBg,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textPrimary,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: COLORS.emeraldPrimary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  sendBtnDisabled: {
    opacity: 0.4,
  },
}));
