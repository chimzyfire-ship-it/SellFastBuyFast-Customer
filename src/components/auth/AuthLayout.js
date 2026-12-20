import { themedSheet, useTheme } from '../../theme/Theme';
import Animated, { FadeIn, ReduceMotion } from 'react-native-reanimated';
import React from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  Image,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';
import AnimatedToast from '../AnimatedToast';

export default function AuthLayout({ title, subtitle, activeTab, showBack = true, children }) {
  const { COLORS, UI, dark } = useTheme();
  const s = useStyles();
  const { goBack, navigate, activeModal } = useNavigation();
  const { toast, dismissToast } = useApp();
  const insets = useSafeAreaInsets();
  const sheet = activeModal?.name === 'onboarding-auth-sheet';
  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={s.screen}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        <View style={[s.mast, { paddingTop: sheet ? 16 : insets.top + 10 }]}>
          <View style={s.row}>
            {showBack && (
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Go back"
                onPress={goBack}
                style={UI.iconButton}
              >
                <Ionicons name="chevron-back" size={22} color={COLORS.textPrimary} />
              </TouchableOpacity>
            )}
            <Image
              source={dark ? require('../../../assets/sellfastbuyfast-logo-white.png') : require('../../../assets/sellfastbuyfast-logo.png')}
              resizeMode="contain"
              accessibilityLabel="SellFastBuyFast"
              style={{ height: 36, width: 112 }}
            />
          </View>
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
          {!!subtitle && <Text style={UI.body}>{subtitle}</Text>}
        </View>
        <View style={[s.form, { paddingBottom: insets.bottom + 24 }]}>
          {activeTab && (
            <View style={s.tabs} accessibilityRole="tablist">
              {['signin', 'signup'].map((id) => {
                const active = activeTab === id;
                return (
                  <TouchableOpacity
                    accessibilityRole="tab"
                    aria-selected={active}
                    key={id}
                    style={[UI.segment, active && UI.segmentSelected]}
                    onPress={() => {
                      if (!active) navigate('auth-' + id);
                    }}
                  >
                    <Text style={[UI.segmentText, active && UI.segmentSelectedText]}>
                      {id === 'signin' ? 'Sign in' : 'Create account'}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
          <Animated.View entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}>{children}</Animated.View>
        </View>
      </ScrollView>
      {sheet && <AnimatedToast key={toast?.id} toast={toast} onDismiss={dismissToast} />}
    </KeyboardAvoidingView>
  );
}
const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  mast: { paddingHorizontal: 22, paddingBottom: 24, width: '100%', maxWidth: 540, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 30 },
  title: { ...UI.title, fontSize: 32, letterSpacing: -1, marginBottom: 6 },
  form: { paddingHorizontal: 22, width: '100%', maxWidth: 540, alignSelf: 'center' },
  tabs: { ...UI.segmentTrack, marginBottom: 24 },
}));
