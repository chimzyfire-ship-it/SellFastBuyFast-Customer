import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';


export default function OfflineBanner({ isOffline }) {
  const { COLORS } = useTheme();
  const styles = useStyles();
  if (!isOffline) return null;

  return (
    <View style={styles.banner}>
      <Ionicons name="cloud-offline-outline" size={16} color={COLORS.white} />
      <Text style={styles.bannerText}>
        You’re offline. Products may be out of date.
      </Text>
    </View>
  );
}

const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  banner: {
    backgroundColor: COLORS.emeraldDark,
    paddingVertical: 6,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    zIndex: 1000,
  },
  bannerText: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
  },
}));
