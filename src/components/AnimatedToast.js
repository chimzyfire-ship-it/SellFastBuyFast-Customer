import { themedSheet } from '../theme/Theme';
import React, { useEffect } from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { useNavigation } from '../navigation/NavigationContext';
import { useReducedMotion } from './AppModal';

const entrance = FadeIn.duration(160).reduceMotion(ReduceMotion.System);
const exit = FadeOut.duration(120).reduceMotion(ReduceMotion.System);
const confirmPulse = {
  '0%': { transform: [{ scale: 1 }] },
  '45%': { transform: [{ scale: 1.12 }] },
  '100%': { transform: [{ scale: 1 }] },
};

export default function AnimatedToast({ toast, onDismiss }) {
  const { top } = useSafeAreaInsets();

  useEffect(() => {
    if (!toast) return;
    if (Platform.OS === 'ios') {
      AccessibilityInfo.announceForAccessibilityWithOptions(toast.bagKey ? toast.message + '. View in bag' : toast.message, { queue: true });
    }
    const timer = setTimeout(() => onDismiss(toast.id), 4500);
    return () => clearTimeout(timer);
  }, [toast, onDismiss]);

  if (!toast) return null;
  return <ToastCard toast={toast} top={top} onDismiss={onDismiss} />;
}

function ToastCard({ toast, top, onDismiss }) {
  const styles = useStyles();
  const reduced = useReducedMotion();
  const success = toast.kind === 'success';
  const { navigate, currentRoute, updateCurrentParams } = useNavigation();
  const openItem = () => {
    onDismiss(toast.id);
    const params = { focusLine: toast.bagKey };
    if (currentRoute.name === 'bag') updateCurrentParams(params);
    else navigate('bag', params);
  };
  const content = (
    <>
      <Animated.View style={[styles.icon, success && !reduced && styles.confirm]} accessible={false}>
        <Ionicons name={success ? 'checkmark-circle' : 'information-circle-outline'} size={21} color="#E2BA7B" />
      </Animated.View>
      <View style={styles.copy}>
        <Text style={styles.message} accessibilityLiveRegion="polite" role="status" numberOfLines={toast.bagKey ? 2 : undefined}>
          {toast.message}
        </Text>
        {toast.bagKey && <Text style={styles.link}>View in bag  ›</Text>}
      </View>
    </>
  );
  return (
    <View style={[styles.overlay, { top: top + 8 }]} pointerEvents="box-none">
      <Animated.View entering={entrance} exiting={exit} style={styles.card}>
        {toast.bagKey ? (
          <TouchableOpacity accessibilityRole="button" accessibilityLabel={toast.message + '. View in bag'}
            onPress={openItem} style={styles.body}>
            {content}
          </TouchableOpacity>
        ) : <View style={styles.body}>{content}</View>}
        <TouchableOpacity accessibilityLabel="Dismiss message" accessibilityRole="button"
          onPress={() => onDismiss(toast.id)} style={styles.close}>
          <Ionicons name="close" size={19} color="#FFFFFF" />
        </TouchableOpacity>
      </Animated.View>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  overlay: { position: 'absolute', left: 12, right: 12, alignItems: 'center', zIndex: 50 },
  card: {
    width: '100%', maxWidth: 420, flexDirection: 'row', alignItems: 'center',
    backgroundColor: COLORS.brand, borderRadius: 18,
    borderWidth: 1, borderColor: COLORS.goldAccent, elevation: 10,
  },
  body: { flex: 1, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 9, paddingLeft: 12 },
  copy: { flex: 1, paddingVertical: 10, gap: 3 },
  link: { fontSize: 13, fontFamily: 'PlusJakartaSans-Bold', color: '#FFFFFF' },
  icon: { alignItems: 'center', justifyContent: 'center', width: 32, height: 32 },
  confirm: Platform.OS === 'web' ? {} : { animationName: confirmPulse, animationDuration: 220, animationTimingFunction: 'ease-out' },
  message: { color: '#FFFFFF', fontSize: 14, fontFamily: 'PlusJakartaSans-SemiBold' },
  close: { alignSelf: 'stretch', width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
}));
