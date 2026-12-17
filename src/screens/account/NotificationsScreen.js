import { themedSheet, useTheme } from '../../theme/Theme';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../../theme/colors';
import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function NotificationsScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { notifications, markNotificationRead, isLoadingCustomerCare, refreshCustomerCare } = useApp();
  const { goBack, navigate } = useNavigation();

  const handlePressNotif = (notif) => {
    markNotificationRead(notif.id);
    if (notif.targetRoute) {
      navigate(notif.targetRoute, notif.targetParams || {});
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

        <Text accessibilityRole="header" style={styles.headerTitle}>Notifications</Text>

        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.subTitle}>Order, delivery and support updates</Text>

        {isLoadingCustomerCare && notifications.length === 0 && (
          <View style={styles.emptyState}>
            <ActivityIndicator color={COLORS.emeraldPrimary} />
            <Text style={styles.emptySub}>Loading notifications…</Text>
          </View>
        )}

        {notifications.map((item) => {
          const isUnread = !item.read;
          return (
            <TouchableOpacity
              key={item.id}
              style={[
                styles.notifCard,
                isUnread && styles.notifCardUnread,
              ]}
              onPress={() => handlePressNotif(item)}
              activeOpacity={0.85}
            >
              <View
                style={[
                  styles.iconCircle,
                  isUnread && styles.iconCircleUnread,
                ]}
              >
                <Ionicons
                  name={isUnread ? 'notifications' : 'notifications-outline'}
                  size={18}
                  color={isUnread ? COLORS.emeraldPrimary : COLORS.textSecondary}
                />
              </View>

              <View style={styles.textWrap}>
                <View style={styles.titleRow}>
                  <Text style={[styles.title, isUnread && styles.titleUnread]}>
                    {item.title}
                  </Text>
                  {isUnread && <View style={styles.unreadDot} />}
                </View>

                <Text style={styles.body}>{item.body}</Text>
                <Text style={styles.time}>{item.time}</Text>
              </View>
            </TouchableOpacity>
          );
        })}

        {!isLoadingCustomerCare && notifications.length === 0 && (
          <View style={styles.emptyState}>
            <View style={styles.emptyIconCircle}>
              <Ionicons name="notifications-off-outline" size={32} color={COLORS.goldAccent} />
            </View>
            <Text style={styles.emptyTitle}>No notifications yet</Text>
            <Text style={styles.emptySub}>
              Order and delivery updates will appear here.
            </Text>
            <TouchableOpacity
              onPress={() => refreshCustomerCare().catch(() => {})}
              accessibilityRole="button"
              style={styles.retryButton}
            >
              <Text style={styles.retryText}>Refresh</Text>
            </TouchableOpacity>
          </View>
        )}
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
    gap: 12,
  },
  subTitle: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Medium',
    color: COLORS.textSecondary,
    marginBottom: 4,
  },
  notifCard: {
    flexDirection: 'row',
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  notifCardUnread: {
    borderColor: COLORS.goldAccent,
    backgroundColor: COLORS.surface,
    borderLeftWidth: 4,
    borderLeftColor: COLORS.emeraldPrimary,
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: COLORS.cardBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconCircleUnread: {
    backgroundColor: COLORS.warmSurface,
  },
  textWrap: {
    flex: 1,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  title: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-SemiBold',
    color: COLORS.textSecondary,
  },
  titleUnread: {
    fontFamily: 'PlusJakartaSans-Bold',
    fontWeight: '700',
    color: COLORS.emeraldPrimary,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.goldAccent,
  },
  body: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 3,
    lineHeight: 18,
  },
  time: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textMuted,
    marginTop: 6,
  },
  emptyState: {
    backgroundColor: COLORS.surface,
    borderRadius: 22,
    padding: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    marginTop: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  retryButton: {
    marginTop: 12,
    minHeight: 44,
    paddingHorizontal: 20,
    borderRadius: 22,
    backgroundColor: COLORS.brand,
    alignItems: 'center',
    justifyContent: 'center',
  },
  retryText: {
    color: COLORS.white,
    fontFamily: FONT.bold, fontSize: 13,
  },
  emptyIconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: 'PlayfairDisplay-Bold',
    color: COLORS.emeraldPrimary,
  },
  emptySub: {
    fontSize: 12.5,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginTop: 6,
  },
}));
