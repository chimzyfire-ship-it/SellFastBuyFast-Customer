import { mobileNumber, phoneSignupEnabled } from '../services/phoneAuth';
import { useTheme } from '../theme/Theme';
import { bagLineKey } from '../services/cartPricing';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState, Text, TouchableOpacity, View, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SessionPrompt, { SessionAction } from '../components/SessionPrompt';

import * as Haptics from 'expo-haptics';
import { createSync, recentSearch } from '../services/shopperState';
import { openShopping, shoppingStorage, saveAccount } from '../services/accountShopping';
import { PRODUCTS, CATEGORIES } from '../data/mockData';
import { supabase } from '../lib/supabase';
import { fetchLiveCategories, fetchLiveProducts, fetchCollections } from '../services/catalogService';
import { cancelOrder as cancelOrderRequest, listOrders } from '../services/orderService';
import {
  addSupportTicketMessage,
  createDispute as createDisputeApi,
  createDemoSupportTicket as createDemoSupportTicketApi,
  createReturnRequest as createReturnRequestApi,
  createSupportTicket as createSupportTicketApi,
  listNotifications,
  listDisputes,
  listReturnRequests,
  listSupportTickets,
  markNotificationRead as markNotificationReadApi,
} from '../services/customerCareService';

const AppContext = createContext();
const MOCKS_ENABLED = process.env.EXPO_PUBLIC_ENABLE_MOCKS === 'true';
const DEMO_MODE = process.env.EXPO_PUBLIC_PAYMENT_MODE !== 'paystack';
const GUEST_USER = {
  id: null,
  name: 'Guest',
  email: '',
  phone: '',
  avatar: null,
  memberSince: '',
  verified: false,
};

function mapAuthUser(authUser) {
  return {
    id: authUser.id,
    name: authUser.user_metadata?.full_name || authUser.email?.split('@')[0] || 'Member',
    email: authUser.email || '',
    phone: authUser.phone || authUser.user_metadata?.phone || '',
    avatar: authUser.user_metadata?.avatar_url || GUEST_USER.avatar,
    memberSince: new Date(authUser.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
    verified: Boolean(authUser.email_confirmed_at || authUser.phone_confirmed_at),
  };
}

function feedback() {
  if (Platform.OS !== 'web') void Haptics.selectionAsync().catch(() => {});
}

export function AppProvider({ children }) {
  const [authUser, setAuthUser] = useState(undefined);
  const handoff = useRef(null);
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setAuthUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);
  if (authUser === undefined) return <SessionPrompt title="Opening your account…" />;
  return <ShoppingSession key={authUser?.id || 'guest'} authUser={authUser} handoff={handoff}>{children}</ShoppingSession>;
}

function ShoppingSession({ children, authUser, handoff }) {
  const { UI } = useTheme();
  const owner = authUser?.id;
  const [initial, setInitial] = useState(() => owner ? undefined : (handoff.current || {}));
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [generation, setGeneration] = useState(0);
  const restoreAccount = useCallback(async () => {
    const account = await openShopping(owner, true);
    setInitial({ ...account, route: { name: 'account' } });
    setGeneration(n => n + 1);
  }, [owner]);
  useEffect(() => {
    if (!owner && initial && handoff.current === initial) handoff.current = null;
  }, [owner, initial, handoff]);
  useEffect(() => {
    if (!owner) return;
    let current = true;
    setError('');
    openShopping(owner).then(stored => {
      if (!current) return;
      const guest = handoff.current;
      handoff.current = null;
      setInitial({
        ...stored,
        dirty: stored.dirty || !!guest?.cart?.length || !!guest?.savedProducts?.length,
        cart: stored?.cart?.length ? stored.cart : guest?.cart || [],
        guestCart: stored?.cart?.length && guest?.cart?.length ? guest.cart : null,
        savedProducts: [...new Map([...(stored?.savedProducts || []), ...(guest?.savedProducts || [])].map(p => [p.id, p])).values()],
        route: guest?.route || { name: 'home' },
      });
    }).catch(() => { if (current) setError('Your saved shopping could not be opened.'); });
    return () => { current = false; };
  }, [owner, attempt, handoff]);
  if (error) return <SessionPrompt error title={error}>
    <SessionAction title="Try again" onPress={() => setAttempt(n => n + 1)} />
    <SessionAction secondary title="Continue without saving this visit" onPress={() => {
      handoff.current = null;
      setInitial({ sessionOnly: true, route: { name: 'home' } });
      setError('');
    }} />
  </SessionPrompt>;
  if (!initial) return <SessionPrompt title="Opening saved shopping…" />;
  if (initial.guestCart) {
    const choose = cart => setInitial({ ...initial, guestCart: null, cart, route: { name: 'bag' } });
    return <SessionPrompt title="Which bag would you like to keep?">
      <Text style={UI.body}>Each bag can hold items from one store. Only the bag you choose will be kept.</Text>
      <SessionAction title={'Saved bag · ' + initial.cart[0].product.merchant} onPress={() => choose(initial.cart)} />
      <SessionAction secondary title={'Bag from this visit · ' + initial.guestCart[0].product.merchant} onPress={() => choose(initial.guestCart)} />
    </SessionPrompt>;
  }
  return <ShopperProvider key={generation} restoreAccount={restoreAccount} initial={initial} authUser={authUser} handoff={handoff}>{children}</ShopperProvider>;
}

const ShopperProvider = ({ children, initial, authUser, handoff, restoreAccount }) => {
  const { COLORS, UI } = useTheme();
  const [recentlyViewed, setRecentlyViewed] = useState(initial.recentlyViewed || []);
  const [searches, setSearches] = useState(initial.searches || []);
  const lastSearchQuery = searches[0] || '';
  const recordRecentlyViewed = useCallback(product => {
    if (!product?.id || !product?.name) return;
    setRecentlyViewed(current => [product, ...current.filter(item => item.id !== product.id)].slice(0, 20));
  }, []);
  const recordSearchQuery = useCallback(query => setSearches(current => recentSearch(current, query)), []);
  const clearActivity = () => {
    setRecentlyViewed([]);
    setSearches([]);
  };

  // Live Catalogue State
  const [liveCategories, setLiveCategories] = useState(MOCKS_ENABLED ? CATEGORIES : []);
  const [liveProducts, setLiveProducts] = useState(MOCKS_ENABLED ? PRODUCTS : []);
  const catalogueRequest = useRef(0);
  const [collections, setCollections] = useState({});
  const [nextPage, setNextPage] = useState(null);
  const [pageStatus, setPageStatus] = useState('ready');
  const loadingPage = useRef(false);
  const [productLoadFailed, setProductLoadFailed] = useState(false);
  const [categoryLoadFailed, setCategoryLoadFailed] = useState(false);
  const [isLoadingCatalogue, setIsLoadingCatalogue] = useState(false);

  // Authentication State
  const user = authUser ? mapAuthUser(authUser) : GUEST_USER;
  const isAuthenticated = Boolean(authUser);
  const [authLoading, setAuthLoading] = useState(false);

  // Intent preservation for Auth redirect
  const [intendedRoute, setIntendedRoute] = useState(null);

  // Cart / Bag state (v1 rule: single merchant per bag)
  const [cart, setCart] = useState(initial.cart || []);

  // Wishlist / Saved items
  const [savedProducts, setSavedProducts] = useState(initial.savedProducts || []);
  const wishlist = savedProducts.map(product => product.id);

  // Saved Addresses
  const [addresses, setAddresses] = useState(initial.addresses || []);
  const [selectedAddressId, setSelectedAddressId] = useState(initial.selectedAddressId ?? addresses.find(a => a.isDefault)?.id ?? null);
  const [syncStatus, setSyncStatus] = useState(initial.offline ? 'offline' : 'saved');
  const sync = useRef(null);
  const firstSave = useRef(true);
  const retrySync = async () => {
    if (sync.current?.dirty) return sync.current.retry();
    try { await restoreAccount(); } catch { setSyncStatus('offline'); }
  };
  useEffect(() => {
    if (!user.id || initial.sessionOnly) return;
    const owner = user.id;
    const session = createSync({
      revision: initial.revision || 0,
      saveLocal: data => shoppingStorage.save(owner, data),
      saveRemote: (revision, snapshot) => saveAccount(owner, revision, snapshot),
      notify: setSyncStatus,
    });
    sync.current = session;
    firstSave.current = true;
    return () => { session.stop(); sync.current = null; };
  }, [user.id, initial]);
  useEffect(() => {
    const changed = !firstSave.current || Boolean(initial.dirty);
    firstSave.current = false;
    sync.current?.update({ cart, savedProducts, addresses, selectedAddressId, recentlyViewed, searches }, changed);
  }, [initial, cart, savedProducts, addresses, selectedAddressId, recentlyViewed, searches]);

  // Orders State
  const [orders, setOrders] = useState([]);

  // Support Tickets State
  const [tickets, setTickets] = useState([]);
  const [returnRequests, setReturnRequests] = useState([]);
  const [disputes, setDisputes] = useState([]);
  const [isLoadingCustomerCare, setIsLoadingCustomerCare] = useState(false);

  // Notifications State
  const [notifications, setNotifications] = useState([]);

  // Merchant Conflict Modal Trigger State
  const [pendingConflictProduct, setPendingConflictProduct] = useState(null);
  const [isMerchantConflictOpen, setIsMerchantConflictOpen] = useState(false);

  // Toast System
  const [toast, setToast] = useState(null);
  const toastId = useRef(0);

  const showToast = (message, kind = 'info') => setToast({ id: ++toastId.current, message, kind });
  const dismissToast = useCallback(id => setToast(current => current?.id === id ? null : current), []);

  // Load Catalogue on Mount
  const loadCatalogueData = useCallback(async () => {
    const request = ++catalogueRequest.current;
    setIsLoadingCatalogue(true);
    void fetchCollections().then(data => {
      if (request === catalogueRequest.current) setCollections(data);
    }).catch(() => { if (request === catalogueRequest.current) setCollections({}); });
    const [categories, products] = await Promise.allSettled([
      fetchLiveCategories(),
      fetchLiveProducts({ pageSize: 24, sortBy: 'recommended', inStock: true }),
    ]);
    if (request !== catalogueRequest.current) return;
    setCategoryLoadFailed(categories.status === 'rejected');
    setProductLoadFailed(products.status === 'rejected');
    if (categories.status === 'fulfilled') setLiveCategories(categories.value);
    if (products.status === 'fulfilled') {
      setLiveProducts(products.value.items);
      setNextPage(products.value.nextCursor);
      setPageStatus('ready');
    }
    setIsLoadingCatalogue(false);
  }, []);

  const loadNextPage = async () => {
    if (!nextPage || loadingPage.current || isLoadingCatalogue) return;
    const request = catalogueRequest.current;
    loadingPage.current = true;
    setPageStatus('loading');
    try {
      const page = await fetchLiveProducts({ pageSize: 24, sortBy: 'recommended', inStock: true, after: nextPage });
      if (request !== catalogueRequest.current) return;
      setLiveProducts(current => [...new Map([...current, ...page.items].map(p => [p.id, p])).values()]);
      setNextPage(page.nextCursor);
      setPageStatus('ready');
    } catch {
      if (request === catalogueRequest.current) setPageStatus('error');
    } finally { loadingPage.current = false; }
  };

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void loadCatalogueData();
        void sync.current?.retry();
        if (isAuthenticated) void refreshOrders().catch(() => {});
      }
    });
    return () => subscription.remove();
  }, [loadCatalogueData]);

  const refreshOrders = useCallback(async () => {
    const data = await listOrders();
    setOrders(data);
    return data;
  }, []);

  const refreshCustomerCare = useCallback(async () => {
    setIsLoadingCustomerCare(true);
    try {
      const [ticketResult, returnResult, disputeResult, notificationResult] = await Promise.allSettled([
        listSupportTickets(),
        listReturnRequests(),
        listDisputes(),
        listNotifications(),
      ]);
      if (ticketResult.status === 'fulfilled') setTickets(ticketResult.value);
      if (returnResult.status === 'fulfilled') setReturnRequests(returnResult.value);
      if (disputeResult.status === 'fulfilled') setDisputes(disputeResult.value);
      if (notificationResult.status === 'fulfilled') setNotifications(notificationResult.value);
      return {
        tickets: ticketResult.status === 'fulfilled' ? ticketResult.value : [],
        returns: returnResult.status === 'fulfilled' ? returnResult.value : [],
        disputes: disputeResult.status === 'fulfilled' ? disputeResult.value : [],
        notifications: notificationResult.status === 'fulfilled' ? notificationResult.value : [],
      };
    } finally {
      setIsLoadingCustomerCare(false);
    }
  }, []);

  useEffect(() => {
    loadCatalogueData();

    if (isAuthenticated) {
      void refreshOrders().catch(() => {});
      void refreshCustomerCare().catch(() => {});
    }
  }, [loadCatalogueData, refreshCustomerCare, refreshOrders, isAuthenticated]);

  function rememberGuest() {
    if (!isAuthenticated) handoff.current = { cart, savedProducts, route: intendedRoute };
  }
  // Auth methods
  const signIn = async (emailOrPhone, password) => {
    setAuthLoading(true);
    try {
      const mobile = phoneSignupEnabled && mobileNumber(emailOrPhone);
      if (!mobile && !emailOrPhone.includes('@')) throw new Error('Check your sign-in details.');
      rememberGuest();
      const { data, error } = await supabase.auth.signInWithPassword(mobile ? {phone:mobile,password} : { email: emailOrPhone.trim(), password });
      if (error) throw error;
      if (!data?.user) throw new Error('Sign in did not return a user session.');
      return { success: true };
    } catch (err) {
      handoff.current = null;
      showToast(err.message || 'Failed to sign in');
      return { success: false, error: err.message };
    } finally {
      setAuthLoading(false);
    }
  };

  const signUp = async (name, email, phone, password) => {
    setAuthLoading(true);
    try {
      const mobile = !email.trim() && phoneSignupEnabled && mobileNumber(phone);
      if (!mobile && !email.includes('@')) throw new Error('A valid email address is required.');
      rememberGuest();
      const { data, error } = await supabase.auth.signUp(mobile ? {
        phone:mobile, password, options:{channel:'sms',data:{full_name:name}}
      } : {
        email: email.trim(),
        password,
        options: { data: { full_name: name, phone }, emailRedirectTo: `${process.env.EXPO_PUBLIC_ACCOUNT_URL || 'https://www.sellfastbuyfast.com'}/account-access.html` },
      });
      if (error) throw error;
      if (!data?.user) throw new Error('Account creation did not return a user.');
      if (!data.session) handoff.current = null;
      showToast(data.session ? 'Account created successfully' : mobile ? 'Check your phone for a verification code' : 'Check your email to confirm your account');
      return { success: true, requiresEmailConfirmation: !mobile && !data.session, verifyPhone: !data.session && mobile };
    } catch (err) {
      handoff.current = null;
      showToast(err.message || 'Failed to create account');
      return { success: false, error: err.message };
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = async ({ redirectToSignIn = false } = {}) => {
    const signOutHandoff = redirectToSignIn ? { route: { name: 'auth-signin' } } : null;
    handoff.current = signOutHandoff;
    try {
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
      return true;
    } catch (error) {
      if (handoff.current === signOutHandoff) handoff.current = null;
      showToast(error.message || 'Could not sign out. Please try again.');
      return false;
    }
  };

  // Wishlist Methods
  const toggleWishlist = (product) => {
    feedback();
    setSavedProducts(previous => previous.some(item => item.id === product.id)
      ? previous.filter(item => item.id !== product.id)
      : [...previous, product]);
    showToast(wishlist.includes(product.id) ? 'Removed from saved items' : 'Saved for later');
  };

  // Cart / Bag Methods with single-merchant enforcement
  const addToCart = (product, color, size, overrideConflict = false, quantity = 1, {notify=true} = {}) => {
    const requestedQuantity = Math.max(1, Math.floor(Number(quantity) || 1));
    if (cart.length > 0) {
      const currentMerchant = cart[0].product.merchantId || cart[0].product.merchant;
      if (currentMerchant !== (product.merchantId || product.merchant) && !overrideConflict) {
        // Trigger single-merchant conflict modal
        setPendingConflictProduct({ product, color, size, quantity: requestedQuantity });
        setIsMerchantConflictOpen(true);
        return false;
      }
    }

    const line = { product, quantity: requestedQuantity, color: color || product.colors?.[0], size: size || product.sizes?.[0] };
    const key = bagLineKey(line);
    setCart(previous => previous.some(item => bagLineKey(item) === key)
      ? previous.map(item => bagLineKey(item) === key ? { ...line, quantity: item.quantity + requestedQuantity } : item)
      : [...previous, line]);
    feedback();
    if (notify) showToast(`Added "${product.name}" to Bag`, 'success');
    return true;
  };

  const replaceCartWithProduct = () => {
    if (pendingConflictProduct) {
      const { product, color, size, quantity = 1 } = pendingConflictProduct;
      setCart([
        {
          product,
          quantity,
          color: color || product.colors?.[0],
          size: size || product.sizes?.[0],
        },
      ]);
      setPendingConflictProduct(null);
      setIsMerchantConflictOpen(false);
      showToast(`Bag updated with items from "${product.merchant}"`, 'success');
    }
  };

  const cancelMerchantConflict = () => {
    setPendingConflictProduct(null);
    setIsMerchantConflictOpen(false);
  };

  const updateCartQuantity = (lineKey, newQty) => {
    if (newQty <= 0) {
      removeFromCart(lineKey);
      return;
    }
    setCart(
      previous => previous.map((item) =>
        bagLineKey(item) === lineKey ? { ...item, quantity: newQty } : item
      )
    );
  };

  const removeFromCart = (lineKey) => {
    setCart(previous => previous.filter((item) => bagLineKey(item) !== lineKey));
    showToast('Item removed from Bag');
  };

  const acceptQuotedPrices = (quotedCart, prices) => {
    setCart(current => current !== quotedCart ? current : current.map(line => {
      const priceMinor = prices.get(line.product.defaultVariantId);
      const price = priceMinor / 100;
      return { ...line, product: { ...line.product, priceMinor, price, formattedPrice: '₦ ' + price.toLocaleString() } };
    }));
  };

  const clearCart = () => {
    setCart([]);
  };

  const addDemoOrder = (order) => {
    setOrders((current) => current.some((item) => item.id === order.id) ? current : [order, ...current]);
  };

  // Addresses Methods
  const addAddress = (newAddr, {notify=true}={}) => {
    const created = {
      id: 'addr_' + Date.now(),
      ...newAddr,
      isDefault: addresses.length === 0 ? true : newAddr.isDefault || false,
    };
    if (created.isDefault) {
      setAddresses(addresses.map((a) => ({ ...a, isDefault: false })).concat(created));
      setSelectedAddressId(created.id);
    } else {
      setAddresses([...addresses, created]);
    }
    if (notify) showToast('Address added', 'success');
    return created.id;
  };

  const setDefaultAddress = (id) => {
    setAddresses(
      addresses.map((a) => ({
        ...a,
        isDefault: a.id === id,
      }))
    );
    setSelectedAddressId(id);
    showToast('Default delivery address updated', 'success');
  };

  const cancelOrder = async (orderId, reason) => {
    try {
      await cancelOrderRequest(orderId, reason);
      await refreshOrders();
      showToast('Order cancelled', 'success');
      return { success: true };
    } catch (err) {
      showToast(err.message || 'Unable to cancel order');
      return { success: false, error: err.message };
    }
  };

  // Support Ticket creation & message response
  const createSupportTicket = async (orderId, subject, category, messageText) => {
    try {
      const input = { orderId, subject, category, message: messageText };
      let newTicket;
      let isLocalDemoTicket = false;
      if (DEMO_MODE && !isAuthenticated) {
        try {
          newTicket = await createDemoSupportTicketApi(input);
        } catch {
          // The mobile preview remains usable while a local Core API restart or
          // deployment is pending; the server path creates the admin alert.
          isLocalDemoTicket = true;
          newTicket = {
            id: `DEMO-TCK-${Date.now()}`,
            orderId,
            subject,
            category,
            status: 'Open',
            createdAt: new Date().toISOString(),
            messages: [{
              id: `DEMO-MSG-${Date.now()}`,
              sender: 'user',
              text: messageText,
              time: new Date().toLocaleString(),
            }],
          };
        }
      } else {
        newTicket = await createSupportTicketApi(input);
      }
      setTickets((current) => [newTicket, ...current]);
      showToast(isLocalDemoTicket ? 'Demo ticket saved. Restart the Core API to alert Admin.' : 'Support ticket created');
      return newTicket;
    } catch (err) {
      showToast(err.message || 'Unable to create support ticket');
      throw err;
    }
  };

  const addMessageToTicket = async (ticketId, text) => {
    try {
      const newMessage = await addSupportTicketMessage(ticketId, text);
      setTickets((current) => current.map((ticket) => (
        ticket.id === ticketId
          ? { ...ticket, status: 'Open', messages: [...ticket.messages, newMessage] }
          : ticket
      )));
      return newMessage;
    } catch (err) {
      showToast(err.message || 'Unable to send message');
      throw err;
    }
  };

  const createReturnRequest = async (orderId, reason, description) => {
    try {
      const request = await createReturnRequestApi({
        orderId,
        reason: [reason, description?.trim()].filter(Boolean).join(': '),
      });
      setReturnRequests((current) => [request, ...current]);
      showToast('Return request submitted for review', 'success');
      return request;
    } catch (err) {
      showToast(err.message || 'Unable to submit return request');
      throw err;
    }
  };

  const markNotificationRead = async (notifId) => {
    setNotifications((current) => current.map((item) => (
      item.id === notifId ? { ...item, read: true } : item
    )));
    try {
      await markNotificationReadApi(notifId);
    } catch {
      void refreshCustomerCare().catch(() => {});
    }
  };

  const createDispute = async (orderId, reason) => {
    try {
      const dispute = await createDisputeApi({ orderId, reason });
      setDisputes((current) => [dispute, ...current]);
      await refreshOrders().catch(() => []);
      showToast('Dispute opened for marketplace review', 'success');
      return dispute;
    } catch (err) {
      showToast(err.message || 'Unable to open dispute');
      throw err;
    }
  };

  return (
    <AppContext.Provider
      value={{
        user,
        isAuthenticated,
        initialRoute: initial.route,
        authLoading,
        signIn,
        signUp,
        signOut,
        liveCategories,
        liveProducts,
        collections, nextPage, pageStatus, loadNextPage,
        searches, clearActivity,
        isOffline: productLoadFailed && categoryLoadFailed,
        isLoadingCatalogue,
        categoryLoadFailed,
        productLoadFailed,
        loadCatalogueData,
        intendedRoute,
        setIntendedRoute,
        cart,
        addToCart,
        updateCartQuantity,
        removeFromCart,
        acceptQuotedPrices,
        clearCart,
        addDemoOrder,
        pendingConflictProduct,
        isMerchantConflictOpen,
        replaceCartWithProduct,
        cancelMerchantConflict,
        savedProducts,
        wishlist,
        toggleWishlist,
        recentlyViewed,
        recordRecentlyViewed,
        lastSearchQuery,
        recordSearchQuery,
        addresses,
        selectedAddressId,
        setSelectedAddressId,
        addAddress,
        setDefaultAddress,
        orders,
        refreshOrders,
        cancelOrder,
        tickets,
        createSupportTicket,
        addMessageToTicket,
        returnRequests,
        createReturnRequest,
        disputes,
        createDispute,
        refreshCustomerCare,
        isLoadingCustomerCare,
        notifications,
        unreadNotifsCount: notifications.filter(item=>!item.read).length,
        markNotificationRead,
        toast,
        dismissToast,
        showToast,
      }}
    >
      {syncStatus !== 'saved' && <SafeAreaView edges={['top']} style={{backgroundColor:COLORS.goldLight}}>
        <View style={{ flexDirection:'row', alignItems:'center', gap:8, paddingHorizontal:14 }}>
          <Text style={{...UI.label,flex:1,color:COLORS.emeraldDark}} accessibilityRole="alert">
            {syncStatus === 'conflict' ? 'Shopping changed elsewhere. Loading the account copy replaces local edits.' :
              syncStatus === 'device' ? 'Could not save to this device.' : 'Account sync paused. Check your connection.'}
          </Text>
          <TouchableOpacity accessibilityRole="button" style={{paddingVertical:15}}
            onPress={syncStatus === 'conflict' ? () => restoreAccount().catch(() => showToast('Could not load account. Try again.')) : retrySync}>
            <Text style={{...UI.label,color:COLORS.emeraldDark}}>{syncStatus === 'conflict' ? 'Load account' : 'Retry'}</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>}
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
