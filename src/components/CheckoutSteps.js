import { themedSheet, useTheme } from '../theme/Theme';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { FONT } from '../theme/colors';

const stages = ['Address', 'Delivery', 'Review'];

export default function CheckoutSteps({ step }) {
  const { COLORS } = useTheme();
  const s = useStyles();
  return (
    <View style={s.steps} accessible accessibilityLabel={`Step ${step} of 3, ${stages[step - 1]}`}>
      {stages.map((title, index) => {
        const done = index + 1 < step;
        const current = index + 1 === step;
        return (
          <View key={title} style={s.segment}>
            <View style={s.caption}>
              {done && <Ionicons name="checkmark-circle" size={16} color={COLORS.emeraldLight} />}
              <Text style={[s.text, current && s.current]}>{title}</Text>
            </View>
            <View style={[s.track, done && s.done, current && s.progress]} />
          </View>
        );
      })}
    </View>
  );
}
const useStyles = themedSheet(({ COLORS }) => StyleSheet.create({
  steps: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: COLORS.surface,
  },
  segment: { flex: 1, gap: 10 },
  caption: { flexDirection: 'row', gap: 4, alignItems: 'center', justifyContent: 'center' },
  text: { fontFamily: FONT.semi, fontSize: 13, color: COLORS.textSecondary },
  current: { fontFamily: FONT.heavy, color: COLORS.emeraldPrimary },
  track: { height: 4, borderRadius: 3, backgroundColor: COLORS.borderLight },
  done: { backgroundColor: COLORS.brand },
  progress: { backgroundColor: COLORS.highlight },
}));
