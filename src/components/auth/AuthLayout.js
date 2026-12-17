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
import { FONT } from '../../theme/colors';
import { useNavigation } from '../../navigation/NavigationContext';
import { useApp } from '../../context/AppContext';
import AnimatedToast from '../AnimatedToast';

export default function AuthLayout({ title, subtitle, activeTab, showBack = true, children }) {
  const { COLORS, UI } = useTheme();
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
                style={s.back}
              >
                <Ionicons name="arrow-back" size={22} color={COLORS.white} />
              </TouchableOpacity>
            )}
            <Image
              source={require('../../../assets/sellfastbuyfast-logo-white.png')}
              resizeMode="contain"
              accessibilityLabel="SellFastBuyFast"
              style={{ height: 38, width: 124 }}
            />
          </View>
          <View style={s.detail}><View style={s.line}/><View style={[s.line,{width:8,opacity:0.6}]}/></View>
          <Text accessibilityRole="header" style={s.title}>
            {title}
          </Text>
          {!!subtitle && <Text style={s.body}>{subtitle}</Text>}
        </View>
        <View style={s.sheet}>
          <View style={[s.form, { paddingBottom: insets.bottom + 24 }]}>
            {activeTab && (
              <View style={s.tabs} accessibilityRole="tablist">
                {['signin', 'signup'].map((id) => {
                  const active = activeTab === id;
                  return (
                    <TouchableOpacity
                      accessibilityRole="tab"
                      accessibilityState={{ selected: active }}
                      key={id}
                      style={[s.tab, active && s.active]}
                      onPress={() => {
                        if (!active) navigate('auth-' + id);
                      }}
                    >
                      <Text style={[UI.label, active && { color: COLORS.white }]}>
                        {id === 'signin' ? 'Sign in' : 'Create account'}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
            <Animated.View entering={FadeIn.duration(140).reduceMotion(ReduceMotion.System)}>{children}</Animated.View>
          </View>
        </View>
      </ScrollView>
      {sheet && <AnimatedToast key={toast?.id} toast={toast} onDismiss={dismissToast} />}
    </KeyboardAvoidingView>
  );
}
const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.brand },
  mast: { paddingHorizontal: 22, paddingBottom: 26, width: '100%', maxWidth: 540, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 22 },
  back: { ...UI.iconButton, backgroundColor: 'rgba(255,255,255,0.14)' },
  detail: {gap:5,flexDirection:'row',marginBottom:9},
  line: {height:4,borderRadius:3,width:28,backgroundColor:COLORS.highlight},
  title: { fontFamily: FONT.display, fontSize: 33, letterSpacing: -0.7, color: COLORS.goldLight },
  body: { ...UI.body, color: '#E0EFE5', marginTop: 7 },
  sheet: {
    flexGrow: 1,
    backgroundColor: COLORS.background,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
  },
  form: { padding: 22, width: '100%', maxWidth: 540, alignSelf: 'center' },
  tabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 16,
    backgroundColor: COLORS.emeraldSubtle,
    marginBottom: 22,
  },
  tab: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 13 },
  active: { backgroundColor: COLORS.brand },
}));
