import React, { useState } from 'react';
import { Pressable } from 'react-native';
import Animated from 'react-native-reanimated';
import { useReducedMotion } from './AppModal';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function PressFeedback({ style, ...props }) {
  const [pressed, setPressed] = useState(false);
  const reduced = useReducedMotion();
  return <AnimatedPressable {...props} onPressIn={() => setPressed(true)} onPressOut={() => setPressed(false)}
    pressRetentionOffset={12}
    style={[style, reduced ? { opacity: pressed ? 0.75 : 1 } : {
      transform: [{ scale: pressed ? 0.97 : 1 }],
      transitionProperty: 'transform', transitionDuration: 110, transitionTimingFunction: 'ease-out',
    }]} />;
}
