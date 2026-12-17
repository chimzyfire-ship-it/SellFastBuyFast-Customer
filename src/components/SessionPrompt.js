import React from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, UI } from '../theme/colors';

export function SessionAction({ title, onPress, secondary }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      onPress={onPress}
      style={[UI.action, secondary && s.secondary]}
    >
      <Text style={[UI.actionText, secondary && s.dark]}>{title}</Text>
    </TouchableOpacity>
  );
}

export default function SessionPrompt({ title, children, error }) {
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={s.body}>
        {children ? (
          <Ionicons
            name={error ? 'cloud-offline-outline' : 'bag-handle-outline'}
            size={40}
            color={COLORS.emeraldPrimary}
          />
        ) : (
          <ActivityIndicator color={COLORS.emeraldPrimary} />
        )}
        <Text style={s.heading} accessibilityRole={error ? 'alert' : 'header'}>
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.background },
  body: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: 14,
    padding: 24,
    alignSelf: 'center',
    width: '100%',
    maxWidth: 500,
  },
  heading: { ...UI.heading, marginBottom: 8 },
  secondary: { backgroundColor: COLORS.emeraldSubtle },
  dark: { color: COLORS.emeraldPrimary },
});
