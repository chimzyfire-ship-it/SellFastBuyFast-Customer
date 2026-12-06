import React, { createContext, useContext, useEffect, useState } from 'react';
import { AccessibilityInfo, Modal, Platform } from 'react-native';

const ReducedMotionContext = createContext(false);

export function ReducedMotionProvider({ children }) {
  const [reduced, setReduced] = useState(() =>
    Platform.OS === 'web' && Boolean(globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches),
  );

  useEffect(() => {
    if (Platform.OS === 'web') {
      const preference = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
      const update = event => setReduced(event.matches);
      preference?.addEventListener('change', update);
      return () => preference?.removeEventListener('change', update);
    }

    let active = true;
    let receivedChange = false;
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', enabled => {
      receivedChange = true;
      setReduced(enabled);
    });
    AccessibilityInfo.isReduceMotionEnabled().then(enabled => {
      if (active && !receivedChange) setReduced(enabled);
    }).catch(() => {});
    return () => {
      active = false;
      subscription.remove();
    };
  }, []);

  return <ReducedMotionContext.Provider value={reduced}>{children}</ReducedMotionContext.Provider>;
}

export function useReducedMotion() {
  return useContext(ReducedMotionContext);
}

export default function AppModal({ animationType = 'fade', ...props }) {
  const reduced = useReducedMotion();
  return <Modal {...props} animationType={reduced ? 'none' : animationType} />;
}
