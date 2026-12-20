import { themedSheet, useTheme, ThemeProvider } from './src/theme/Theme';
import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  ActivityIndicator,
  Pressable,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView, initialWindowMetrics } from 'react-native-safe-area-context';
import { ReducedMotionProvider } from './src/components/AppModal';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { useFonts, PlayfairDisplay_700Bold, PlayfairDisplay_600SemiBold } from '@expo-google-fonts/playfair-display';
import {
  PlusJakartaSans_400Regular,
  PlusJakartaSans_500Medium,
  PlusJakartaSans_600SemiBold,
  PlusJakartaSans_700Bold,
  PlusJakartaSans_800ExtraBold,
} from '@expo-google-fonts/plus-jakarta-sans';


import { AppProvider, useApp } from './src/context/AppContext';
import { NavigationProvider, useNavigation } from './src/navigation/NavigationContext';

import Header from './src/components/Header';
import BottomNav from './src/components/BottomNav';
import OfflineBanner from './src/components/OfflineBanner';
import ErrorBoundary from './src/components/ErrorBoundary';
import AnimatedToast from './src/components/AnimatedToast';
import OnboardingAuthSheet from './src/components/OnboardingAuthSheet';

// Global Modals
import MerchantConflictModal from './src/screens/checkout/MerchantConflictModal';
import PaystackPaymentScreen from './src/screens/checkout/PaystackPaymentScreen';
import ProductReviewsModal from './src/components/ProductReviewsModal';
import ImageGalleryModal from './src/components/ImageGalleryModal';
import InvoiceViewerModal from './src/components/InvoiceViewerModal';
import ProductQuickLookModal from './src/components/ProductQuickLookModal';

// Discovery Screens
import HomeScreen from './src/screens/discovery/HomeScreen';
import OnboardingScreen from './src/screens/discovery/OnboardingScreen';
import CategoryScreen from './src/screens/discovery/CategoryScreen';
import SearchScreen from './src/screens/discovery/SearchScreen';
import ProductDetailScreen from './src/screens/discovery/ProductDetailScreen';
import MerchantStoreScreen from './src/screens/discovery/MerchantStoreScreen';

// Auth Screens
import SignInScreen from './src/screens/auth/SignInScreen';
import SignUpScreen from './src/screens/auth/SignUpScreen';
import VerifyOTPScreen from './src/screens/auth/VerifyOTPScreen';
import PasswordRecoveryScreen from './src/screens/auth/PasswordRecoveryScreen';

// Account Screens
import AccountScreen from './src/screens/account/AccountScreen';
import AddressBookScreen from './src/screens/account/AddressBookScreen';
import NotificationsScreen from './src/screens/account/NotificationsScreen';
import PrivacyScreen from './src/screens/account/PrivacyScreen';
import SavedScreen from './src/screens/account/SavedScreen';

// Bag & Checkout Screens
import BagScreen from './src/screens/checkout/BagScreen';
import CheckoutAddressScreen from './src/screens/checkout/CheckoutAddressScreen';
import CheckoutDeliveryScreen from './src/screens/checkout/CheckoutDeliveryScreen';
import CheckoutReviewScreen from './src/screens/checkout/CheckoutReviewScreen';
import CheckoutProcessingScreen from './src/screens/checkout/CheckoutProcessingScreen';
import OrderConfirmationScreen from './src/screens/checkout/OrderConfirmationScreen';
import CheckoutFailedScreen from './src/screens/checkout/CheckoutFailedScreen';

// Orders & Support Screens
import OrdersListScreen from './src/screens/orders/OrdersListScreen';
import OrderDetailScreen from './src/screens/orders/OrderDetailScreen';
import OrderTrackingScreen from './src/screens/orders/OrderTrackingScreen';
import ReturnRequestScreen from './src/screens/orders/ReturnRequestScreen';
import ReturnStatusScreen from './src/screens/orders/ReturnStatusScreen';
import CancelOrderScreen from './src/screens/orders/CancelOrderScreen';
import RefundStatusScreen from './src/screens/orders/RefundStatusScreen';
import CreateSupportTicketScreen from './src/screens/orders/CreateSupportTicketScreen';
import SupportTicketScreen from './src/screens/orders/SupportTicketScreen';
import CreateDisputeScreen from './src/screens/orders/CreateDisputeScreen';

function AppContent() {
  const { COLORS, UI } = useTheme();
  const styles = useStyles();
  const { currentRoute, routeHistory, activeTab, selectTab, navigate, goBack, reset } = useNavigation();
  const { isAuthenticated, cart, wishlist = [], unreadNotifsCount, toast, dismissToast, isOffline } = useApp();
  const cartCount = Array.isArray(cart)
    ? cart.reduce((total, item) => total + (item.quantity || 1), 0)
    : 0;

  const renderScreen = () => {
    switch (currentRoute.name) {
      case 'onboarding':
        return <OnboardingScreen />;

      // Auth Routes
      case 'auth-signin':
        return <SignInScreen />;
      case 'auth-signup':
        return <SignUpScreen />;
      case 'auth-verify':
        return <VerifyOTPScreen />;
      case 'auth-recover':
        return <PasswordRecoveryScreen />;

      // Discovery Routes
      case 'home':
        return <HomeScreen />;
      case 'search':
        return <SearchScreen />;
      case 'category':
      case 'categories':
        return <CategoryScreen />;
      case 'product-detail':
        return <ProductDetailScreen />;
      case 'merchant-store':
        return <MerchantStoreScreen />;

      // Checkout Routes
      case 'bag':
        return <BagScreen />;
      case 'checkout-address':
        return <CheckoutAddressScreen />;
      case 'checkout-delivery':
        return <CheckoutDeliveryScreen />;
      case 'checkout-review':
        return <CheckoutReviewScreen />;
      case 'checkout-processing':
        return <CheckoutProcessingScreen />;
      case 'checkout-confirmation':
        return <OrderConfirmationScreen />;
      case 'checkout-failed':
        return <CheckoutFailedScreen />;

      // Orders & Support Routes
      case 'orders':
      case 'orders-list':
        return <OrdersListScreen />;
      case 'order-detail':
        return <OrderDetailScreen />;
      case 'order-tracking':
        return <OrderTrackingScreen />;
      case 'order-return':
      case 'return-request':
        return <ReturnRequestScreen />;
      case 'return-status':
        return <ReturnStatusScreen />;
      case 'order-cancel':
        return <CancelOrderScreen />;
      case 'refund-status':
        return <RefundStatusScreen />;
      case 'create-ticket':
        return <CreateSupportTicketScreen />;
      case 'support-ticket':
        return <SupportTicketScreen />;
      case 'create-dispute':
        return <CreateDisputeScreen />;

      // Account Routes
      case 'account':
        return <AccountScreen />;
      case 'account-addresses':
        return <AddressBookScreen />;
      case 'account-notifications':
        return <NotificationsScreen />;
      case 'account-privacy':
        return <PrivacyScreen />;
      case 'saved':
      case 'account-saved':
        return <SavedScreen />;

      case 'not-found':
        return (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 28, backgroundColor: COLORS.background }}>
            <Ionicons name="compass-outline" size={38} color={COLORS.emeraldPrimary} />
            <Text style={[UI.heading, {marginTop:12,textAlign:'center'}]}>This page is unavailable</Text>
            <Text style={[UI.body,{marginTop:6,textAlign:'center'}]}>The link may be old or the page may have moved.</Text>
            <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
              <Pressable accessibilityRole="button" onPress={goBack} style={{padding:14}}><Text style={UI.label}>Go back</Text></Pressable>
              <Pressable accessibilityRole="button" onPress={() => reset('home')} style={{padding:14}}><Text style={UI.label}>Go to Home</Text></Pressable>
            </View>
          </View>
        );

      default:
        return <View accessibilityRole="alert" style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Text>This page is unavailable.</Text></View>;
    }
  };

  const isStandalone = ['onboarding', 'auth-signin', 'auth-signup', 'auth-verify', 'auth-recover'].includes(currentRoute.name);

  const { dark } = useTheme();
  const showTopHeader = currentRoute.name === 'home';
  const hasPageBackground = ['home', 'account', 'category', 'product-detail'].includes(currentRoute.name);
  const showBottomNav = ['home', 'search', 'category', 'account'].includes(currentRoute.name)
    || (['bag', 'saved'].includes(currentRoute.name) && routeHistory.length === 1);

  const mainContent = (
    <SafeAreaView edges={['left', 'right', 'bottom']} style={styles.safeContainer}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: hasPageBackground ? COLORS.background : COLORS.surface }} />
      <StatusBar style={dark ? 'light' : 'dark'} backgroundColor="transparent" translucent />

      {/* Offline Banner */}
      <OfflineBanner isOffline={isOffline} />

      {/* Main Top Header */}
      {showTopHeader && (
        <Header
          isAuthenticated={isAuthenticated}
          notificationCount={unreadNotifsCount}
          onNotificationPress={() => navigate('account-notifications')}
        />
      )}

      {/* Active Screen View wrapped in isolated ErrorBoundary */}
      <View style={styles.screenWrapper}>
        <ErrorBoundary key={currentRoute.name} routeKey={currentRoute.name} onReset={() => navigate('home')}>
          {renderScreen()}
        </ErrorBoundary>
      </View>

      {/* Animated Spring Toast Feedback */}
      <AnimatedToast key={toast?.id} toast={toast} onDismiss={dismissToast} />

      {/* Global Modals */}
      <MerchantConflictModal />
      <PaystackPaymentScreen />
      <ProductReviewsModal />
      <ImageGalleryModal />
      <InvoiceViewerModal />
      <ProductQuickLookModal />

      {/* Fixed Bottom Navigation */}
      {showBottomNav && (
        <BottomNav
          activeTab={activeTab}
          cartCount={cartCount}
          onSelectTab={selectTab}
          wishlistCount={Array.isArray(wishlist) ? wishlist.length : 0}
        />
      )}
    </SafeAreaView>
  );

  return (
    <>
      {isStandalone ? (
        <View style={styles.fullScreenEdgeToEdge}>
          <StatusBar style={currentRoute.name === 'onboarding' || dark ? 'light' : 'dark'} translucent backgroundColor="transparent" />
          <ErrorBoundary key={currentRoute.name} routeKey={currentRoute.name} onReset={() => navigate('home')}>
            {renderScreen()}
          </ErrorBoundary>
          <AnimatedToast key={toast?.id} toast={toast} onDismiss={dismissToast} />
        </View>
      ) : (
        mainContent
      )}
      <OnboardingAuthSheet nativeSwipeDismissal />
    </>
  );
}

export default function App() {
  return (
    <SafeAreaProvider initialMetrics={initialWindowMetrics}>
      <ThemeProvider>
        <ShopperApp />
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function ShopperApp() {
  const { COLORS, dark } = useTheme();
  const styles = useStyles();
  const [fontsLoaded, fontError] = useFonts({
    'PlayfairDisplay-Bold': PlayfairDisplay_700Bold,
    'PlayfairDisplay-SemiBold': PlayfairDisplay_600SemiBold,
    'PlusJakartaSans-Regular': PlusJakartaSans_400Regular,
    'PlusJakartaSans-Medium': PlusJakartaSans_500Medium,
    'PlusJakartaSans-SemiBold': PlusJakartaSans_600SemiBold,
    'PlusJakartaSans-Bold': PlusJakartaSans_700Bold,
    'PlusJakartaSans-ExtraBold': PlusJakartaSans_800ExtraBold,
  });

  if (!fontsLoaded && !fontError) {
    return (
      <View style={styles.startup} accessibilityLiveRegion="polite">
        <StatusBar style={dark ? 'light' : 'dark'} />
        <ActivityIndicator color={COLORS.emeraldPrimary} />
        <Text style={styles.startupLabel}>Opening SellFastBuyFast…</Text>
      </View>
    );
  }

  return (
    <ReducedMotionProvider>
      <AppProvider>
        <NavigationProvider>
          <AppContent />
        </NavigationProvider>
      </AppProvider>
    </ReducedMotionProvider>
  );
}

const useStyles = themedSheet(({ COLORS, UI }) => StyleSheet.create({
  startup: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, backgroundColor: COLORS.background },
  startupLabel: UI.label,
  fullScreenEdgeToEdge: {
    flex: 1,
    backgroundColor: '#072019',
    width: '100%',
    height: '100%',
  },
  safeContainer: { flex: 1, backgroundColor: COLORS.surface },
  screenWrapper: { flex: 1, backgroundColor: COLORS.background },
}));
