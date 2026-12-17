import { themedSheet, useTheme } from '../../theme/Theme';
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
import { FONT } from '../../theme/colors';
import { useNavigation } from '../../navigation/NavigationContext';

export default function RefundStatusScreen() {
  const { COLORS } = useTheme();
  const styles = useStyles();
  const { currentRoute, goBack, navigate } = useNavigation();

  const refundId = currentRoute.params?.refundId;

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity accessibilityLabel="Go back" accessibilityRole="button" style={styles.backButton} onPress={goBack}>
          <Ionicons name="arrow-back" size={22} color={COLORS.emeraldPrimary} />
        </TouchableOpacity>
        <Text accessibilityRole="header" style={styles.headerTitle}>{refundId ? `Refund #${refundId}` : 'Refund status'}</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.card}>
          <View style={styles.iconCircle}>
            <Ionicons name="wallet-outline" size={32} color={COLORS.goldAccent} />
          </View>
          <Text style={styles.amountText}>Status unavailable</Text>
          <Text style={styles.statusLabel}>We can’t show the refund status here yet.</Text>
        </View>

        <View style={styles.detailsCard}>
          <Text style={styles.cardTitle}>Need an update?</Text>
          <Text style={styles.rowLabel}>
            Open the order and contact support with your order number to check on your refund.
          </Text>
        </View>

        <TouchableOpacity style={styles.btn} onPress={() => navigate('orders')}>
          <Text style={styles.btnText}>Back to My Orders</Text>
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
  backButton: UI.iconButton,
  headerTitle: UI.topTitle,
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  card: {
    backgroundColor: COLORS.brand,
    borderRadius: 20,
    padding: 24,
    alignItems: 'center',
  },
  iconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: COLORS.emeraldDark,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 12,
  },
  amountText: {
    fontFamily: FONT.heavy, fontSize: 30,
    color: COLORS.goldLight,
  },
  statusLabel: {
    color: COLORS.white,
    fontFamily: FONT.semi, fontSize: 13,

    marginTop: 6,
  },
  detailsCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    gap: 12,
  },
  cardTitle: {
    fontFamily: FONT.bold, fontSize: 13,
    color: COLORS.emeraldPrimary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  rowLabel: {
    fontFamily: FONT.regular, fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  rowVal: {
    fontFamily: FONT.bold, fontSize: 12.5,
    color: COLORS.textPrimary,
  },
  btn: {
    backgroundColor: COLORS.brand,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  btnText: {
    color: COLORS.white,
    fontFamily: FONT.semi, fontSize: 14,
  },
}));
