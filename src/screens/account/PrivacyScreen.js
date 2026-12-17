import { themedSheet, useTheme } from '../../theme/Theme';
import { requestAccountDeletion } from '../../services/customerCareService';
import { createIdempotencyKey } from '../../services/apiClient';
import React, { useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import { useApp } from '../../context/AppContext';
import { useNavigation } from '../../navigation/NavigationContext';

export default function PrivacyScreen() {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { showToast, signOut } = useApp();
  const { goBack, navigate } = useNavigation();
  const deletionKey = useRef(createIdempotencyKey('account-deletion'));
  const deletionPending = useRef(false);

  const handleRequestDeletion = () => {
    Alert.alert(
      'Request account deletion',
      'This initiates a data-erasure review under applicable privacy requirements. Records we must retain for legal, accounting, or transaction purposes will be handled separately.',
      [
        {
          text: 'Submit request',
          style: 'destructive',
          onPress: async () => {
            if(deletionPending.current)return;
            deletionPending.current=true;
            try {await requestAccountDeletion(deletionKey.current);showToast && showToast('Account deletion review requested');await signOut?.();}
            catch(error){showToast && showToast(error.message || 'Your request could not be submitted. Please retry.');}
            finally{deletionPending.current=false;}
          },
        },
        { text: 'Cancel', style: 'cancel' },
      ]
    );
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

        <Text accessibilityRole="header" style={styles.headerTitle}>Privacy & Security</Text>

        <View style={{ width: 44 }} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.bentoCard}>
          <Ionicons name="shield-checkmark-outline" size={30} color={COLORS.emeraldPrimary}/>
          <Text style={[UI.heading,{marginVertical:10}]}>Your account data</Text>
          <Text style={UI.body}>Manage your delivery details or contact support about access to your data and privacy preferences.</Text>
          <TouchableOpacity accessibilityRole="link" style={styles.actionBtn} onPress={()=>navigate('account-addresses')}>
            <Ionicons name="location-outline" size={20} color={COLORS.emeraldPrimary}/>
            <Text style={styles.actionText}>Manage addresses</Text>
          </TouchableOpacity>
          <TouchableOpacity accessibilityRole="link" style={styles.actionBtn} onPress={()=>navigate('create-ticket',{topic:'privacy'})}>
            <Ionicons name="chatbubbles-outline" size={20} color={COLORS.emeraldPrimary}/>
            <Text style={styles.actionText}>Ask about my data</Text>
          </TouchableOpacity>
        </View>
        <View style={styles.bentoCard}>
          <TouchableOpacity
            style={[styles.actionBtn, { borderBottomWidth: 0 }]}
            activeOpacity={0.8}
            onPress={handleRequestDeletion}
          >
            <View style={[styles.actionIconCircle, { backgroundColor: COLORS.warningSurface }]}>
              <Ionicons name="trash-outline" size={18} color={COLORS.badgeRed} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[styles.actionText, { color: COLORS.badgeRed }]}>
                Request account deletion
              </Text>
              <Text style={styles.actionSub}>Submit a request for review. This signs you out.</Text>
            </View>
            <Ionicons name="chevron-forward" size={16} color={COLORS.badgeRed} />
          </TouchableOpacity>
        </View>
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
  bentoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 6,
    elevation: 2,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.cardBg,
  },
  actionIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.warmSurface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 13.5,
    fontFamily: 'PlusJakartaSans-Bold',
    color: COLORS.emeraldPrimary,
  },
  actionSub: {
    fontSize: 12,
    fontFamily: 'PlusJakartaSans-Regular',
    color: COLORS.textSecondary,
    marginTop: 2,
  },
}));
