import React, { useEffect, useState } from 'react';
import {
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import AppModal from './AppModal';
import ErrorBoundary from './ErrorBoundary';
import { useNavigation } from '../navigation/NavigationContext';
import SignInScreen from '../screens/auth/SignInScreen';
import SignUpScreen from '../screens/auth/SignUpScreen';
import VerifyOTPScreen from '../screens/auth/VerifyOTPScreen';
import PasswordRecoveryScreen from '../screens/auth/PasswordRecoveryScreen';

const AUTH_SCREENS = {
  'auth-signin': SignInScreen,
  'auth-signup': SignUpScreen,
  'auth-verify': VerifyOTPScreen,
  'auth-recover': PasswordRecoveryScreen,
};

export default function OnboardingAuthSheet({ nativeSwipeDismissal = false }) {
  const { activeModal, closeModal, goBack } = useNavigation();
  const routeHistory = activeModal?.name === 'onboarding-auth-sheet'
    ? activeModal.params?.routeHistory || []
    : [];
  const route = routeHistory[routeHistory.length - 1];
  const [retainedRoute, setRetainedRoute] = useState(route || null);
  const screenRoute = route || retainedRoute;
  const Screen = AUTH_SCREENS[screenRoute?.name];
  const visible = Boolean(route && AUTH_SCREENS[route.name]);
  const requestClose = Platform.OS === 'ios' ? closeModal : goBack;

  useEffect(() => {
    if (route) {
      setRetainedRoute(route);
      return undefined;
    }
    if (!retainedRoute || Platform.OS === 'ios') return undefined;
    const timeout = setTimeout(() => setRetainedRoute(null), 350);
    return () => clearTimeout(timeout);
  }, [route, retainedRoute]);

  const handleDismiss = () => {
    if (!visible) setRetainedRoute(null);
  };

  if (Platform.OS === 'ios') {
    return (
      <AppModal
        visible={visible}
        animationType="slide"
        presentationStyle="pageSheet"
        transparent={false}
        onRequestClose={requestClose}
        onDismiss={handleDismiss}
        {...(nativeSwipeDismissal ? { allowSwipeDismissal: true } : {})}
      >
        <View style={styles.iosSheet} accessibilityViewIsModal>
          {Screen && (
            <ErrorBoundary
              key={screenRoute.name}
              routeKey={screenRoute.name}
              onReset={closeModal}
            >
              <Screen />
            </ErrorBoundary>
          )}
        </View>
      </AppModal>
    );
  }

  return (
    <AppModal
      visible={visible}
      animationType="slide"
      presentationStyle="overFullScreen"
      transparent
      statusBarTranslucent={Platform.OS === 'android'}
      navigationBarTranslucent={Platform.OS === 'android'}
      onRequestClose={requestClose}
      onDismiss={handleDismiss}
    >
      <View style={styles.androidModal}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={closeModal}
          accessibilityRole="button"
          accessibilityLabel="Close account access sheet"
        />
        <View style={styles.androidSheet} accessibilityViewIsModal>
          {Screen && (
            <ErrorBoundary
              key={screenRoute.name}
              routeKey={screenRoute.name}
              onReset={closeModal}
            >
              <Screen />
            </ErrorBoundary>
          )}
        </View>
      </View>
    </AppModal>
  );
}

const styles = StyleSheet.create({
  iosSheet: {
    flex: 1,
    backgroundColor: '#071812',
  },
  androidModal: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(3, 18, 13, 0.42)',
  },
  androidSheet: {
    width: '100%',
    height: '94%',
    maxHeight: 960,
    alignSelf: 'center',
    overflow: 'hidden',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: '#071812',
  },
});
