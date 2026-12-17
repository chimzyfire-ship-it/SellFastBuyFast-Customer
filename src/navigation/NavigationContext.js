import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { BackHandler, Linking } from 'react-native';
import { useApp } from '../context/AppContext';

const NavigationContext = createContext();

const PROTECTED_ROUTES = new Set([
  'orders', 'account-addresses', 'account-notifications', 'account-privacy', 'create-ticket', 'support-ticket',
  'checkout-address', 'checkout-delivery', 'checkout-review', 'checkout-paystack', 'checkout-processing',
  'checkout-confirmation', 'checkout-failed', 'order-cancel', 'order-return',
  'return-status', 'create-dispute', 'refund-status',
]);
const DEMO_GUEST_ROUTES = new Set([
  'orders', 'account-addresses', 'account-notifications',
  'checkout-address', 'checkout-delivery', 'checkout-review', 'checkout-paystack', 'checkout-processing',
  'checkout-confirmation', 'checkout-failed', 'create-ticket', 'support-ticket',
]);
const ROOT_TAB_ROUTES = new Set(['home', 'account']);
const AUTH_ROUTES = new Set(['auth-signin', 'auth-signup', 'auth-verify', 'auth-recover']);
const ONBOARDING_AUTH_MODAL = 'onboarding-auth-sheet';
const ROUTE_ALIASES = {
  categories: 'category',
  wishlist: 'saved',
  'account-saved': 'saved',
  'orders-list': 'orders',
  'return-request': 'order-return',
};
const ROUTES = new Set([
  'onboarding', 'home', 'search', 'category', 'product-detail', 'merchant-store',
  'auth-signin', 'auth-signup', 'auth-verify', 'auth-recover', 'account',
  'account-addresses', 'account-notifications', 'account-privacy', 'saved', 'bag',
  'checkout-address', 'checkout-delivery', 'checkout-review', 'checkout-processing',
  'checkout-paystack',
  'checkout-confirmation', 'checkout-failed', 'orders', 'order-detail', 'order-tracking',
  'order-cancel', 'order-return', 'return-status', 'create-ticket', 'support-ticket',
  'refund-status', 'create-dispute', 'not-found',
]);
const isCheckoutDemo = process.env.EXPO_PUBLIC_PAYMENT_MODE !== 'paystack';

function routeEntry(routeName, params = {}) {
  const requestedRoute = typeof routeName === 'object' ? routeName?.name : routeName;
  const routeParams = typeof routeName === 'object' ? routeName?.params || {} : params;
  const name = ROUTE_ALIASES[requestedRoute] || requestedRoute;
  if (ROUTES.has(name)) return { name, params: routeParams };
  return { name: 'not-found', params: { requestedRoute: String(requestedRoute || 'unknown'), ...routeParams } };
}

function tabForRoute(routeName, previousTab = 'home') {
  if (routeName === 'home') return 'home';
  if (['search', 'category'].includes(routeName)) return 'category';
  if (routeName === 'bag') return 'bag';
  if (routeName === 'saved') return 'wishlist';
  if (routeName === 'account') return 'account';
  return previousTab;
}

export const NavigationProvider = ({ children }) => {
  const { initialRoute, isAuthenticated, setIntendedRoute, showToast } = useApp();
  const startingRoute = routeEntry(initialRoute || { name: 'onboarding', params: {} });
  const [currentRoute, setCurrentRoute] = useState(startingRoute);
  const [routeHistory, setRouteHistory] = useState([startingRoute]);
  const [activeModal, setActiveModal] = useState(null);
  const [activeTab, setActiveTab] = useState(tabForRoute(startingRoute.name));

  const reset = useCallback((routeName, params = {}) => {
    const next = routeEntry(routeName, params);
    setActiveModal(null);
    setRouteHistory([next]);
    setCurrentRoute(next);
    setActiveTab(tabForRoute(next.name, 'home'));
  }, []);

  const navigate = useCallback((requestedName, params = {}) => {
    const next = routeEntry(requestedName, params);
    const routeName = next.name;
    const needsDeliverySession = process.env.EXPO_PUBLIC_DELIVERY_MODE === 'shipbubble' && routeName.startsWith('checkout-');
    const allowsGuestDemoRoute = isCheckoutDemo && !needsDeliverySession && DEMO_GUEST_ROUTES.has(routeName);
    if (PROTECTED_ROUTES.has(routeName) && !isAuthenticated && !allowsGuestDemoRoute) {
      setIntendedRoute(next);
      showToast('Please sign in to continue');
      const signIn = { name: 'auth-signin', params: { returnTo: routeName } };
      setActiveModal(null);
      setRouteHistory(previous => [...previous, signIn]);
      setCurrentRoute(signIn);
      return;
    }

    if (AUTH_ROUTES.has(routeName) && (currentRoute.name === 'onboarding' || activeModal?.name === ONBOARDING_AUTH_MODAL)) {
      setActiveModal(previousModal => {
        const history = previousModal?.name === ONBOARDING_AUTH_MODAL
          ? previousModal.params?.routeHistory || []
          : [];
        const current = history[history.length - 1];
        if (current?.name === next.name && JSON.stringify(current.params) === JSON.stringify(next.params)) {
          return previousModal;
        }
        return {
          name: ONBOARDING_AUTH_MODAL,
          params: { routeHistory: [...history, next] },
        };
      });
      return;
    }

    if (routeName === 'checkout-paystack') {
      setActiveModal({ name: 'checkout-paystack', params: next.params });
      return;
    }

    setActiveModal(null);
    setActiveTab(previous => tabForRoute(routeName, previous));
    if (ROOT_TAB_ROUTES.has(routeName)) {
      setRouteHistory([next]);
      setCurrentRoute(next);
      return;
    }
    setRouteHistory(previous => {
      const last = previous[previous.length - 1];
      if (last?.name === next.name && JSON.stringify(last.params) === JSON.stringify(next.params)) return previous;
      return [...previous, next];
    });
    setCurrentRoute(next);
  }, [activeModal?.name, currentRoute.name, isAuthenticated, setIntendedRoute, showToast]);

  const updateCurrentParams = useCallback((updates = {}) => {
    setCurrentRoute(current => ({ ...current, params: { ...current.params, ...updates } }));
    setRouteHistory(previous => {
      if (!previous.length) return previous;
      const history = [...previous];
      const last = history[history.length - 1];
      history[history.length - 1] = { ...last, params: { ...last.params, ...updates } };
      return history;
    });
  }, []);

  const popTo = useCallback((routeName, params = {}) => {
    const target = routeEntry(routeName, params);
    let index = -1;
    for (let cursor = routeHistory.length - 1; cursor >= 0; cursor -= 1) {
      if (routeHistory[cursor].name === target.name) {
        index = cursor;
        break;
      }
    }
    if (index < 0) {
      navigate(routeName, params);
      return;
    }
    const history = routeHistory.slice(0, index + 1);
    const previous = history[index];
    const next = { ...previous, params: { ...previous.params, ...params } };
    history[index] = next;
    setActiveModal(null);
    setRouteHistory(history);
    setCurrentRoute(next);
    setActiveTab(tabForRoute(next.name, activeTab));
  }, [routeHistory, navigate, activeTab]);

  const closeModal = useCallback(() => setActiveModal(null), []);
  const openModal = useCallback((modalName, params = {}) => setActiveModal({ name: modalName, params }), []);

  const goBack = useCallback(() => {
    if (activeModal?.name === ONBOARDING_AUTH_MODAL) {
      setActiveModal(previousModal => {
        const history = previousModal?.params?.routeHistory || [];
        if (history.length <= 1) return null;
        return {
          ...previousModal,
          params: { ...previousModal.params, routeHistory: history.slice(0, -1) },
        };
      });
      return true;
    }
    if (activeModal) {
      setActiveModal(null);
      return true;
    }
    if (routeHistory.length > 1) {
      const history = routeHistory.slice(0, -1);
      const previous = history[history.length - 1];
      setRouteHistory(history);
      setCurrentRoute(previous);
      setActiveTab(tabForRoute(previous.name, activeTab));
      return true;
    }
    if (currentRoute.name !== 'home') {
      reset('home');
      return true;
    }
    return false;
  }, [activeModal, routeHistory, currentRoute.name, activeTab, reset]);

  const selectTab = useCallback(tabId => {
    const routes = { home: 'home', category: 'category', bag: 'bag', wishlist: 'saved', account: 'account' };
    const routeName = routes[tabId];
    if (routeName) reset(routeName);
  }, [reset]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => goBack());
    return () => subscription.remove();
  }, [goBack]);

  useEffect(() => {
    let active = true;
    const openAccount = url => {
      if (active && url === 'sellfastbuyfast://account/sign-in') {
        reset(isAuthenticated ? 'account' : 'auth-signin');
      }
    };
    Linking.getInitialURL().then(openAccount).catch(() => {});
    const subscription = Linking.addEventListener('url', event => openAccount(event.url));
    return () => { active = false; subscription.remove(); };
  }, [isAuthenticated, reset]);

  return (
    <NavigationContext.Provider value={{
      currentRoute,
      routeHistory,
      activeModal,
      activeTab,
      navigate,
      goBack,
      reset,
      popTo,
      updateCurrentParams,
      openModal,
      closeModal,
      selectTab,
    }}>
      {children}
    </NavigationContext.Provider>
  );
};

export const useNavigation = () => useContext(NavigationContext);
