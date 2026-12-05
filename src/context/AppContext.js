import { bagLineKey } from '../services/cartPricing';
import { demoDelivery } from '../services/checkoutService';
import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { AppState } from 'react-native';
import { PRODUCTS, CATEGORIES } from '../data/mockData';
import { supabase } from '../lib/supabase';
import { fetchLiveCategories, fetchLiveProducts } from '../services/catalogService';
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
  avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80',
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

export const AppProvider = ({ children }) => {
  // Live Catalogue State
  const [liveCategories, setLiveCategories] = useState(MOCKS_ENABLED ? CATEGORIES : []);
  const [liveProducts, setLiveProducts] = useState(MOCKS_ENABLED ? PRODUCTS : []);
  const catalogueRequest = useRef(0);
  const [categoryLoadFailed, setCategoryLoadFailed] = useState(false);
  const [isLoadingCatalogue, setIsLoadingCatalogue] = useState(false);

  // Authentication State
  const [user, setUser] = useState(GUEST_USER);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);

  // Intent preservation for Auth redirect
  const [intendedRoute, setIntendedRoute] = useState(null);

  // Cart / Bag state (v1 rule: single merchant per bag)
  const [cart, setCart] = useState([]);

  // Wishlist / Saved items
  const [savedProducts, setSavedProducts] = useState(MOCKS_ENABLED ? PRODUCTS.filter(p => ['p1', 'p4'].includes(p.id)) : []);
  const wishlist = savedProducts.map(product => product.id);

  // Saved Addresses
  const [addresses, setAddresses] = useState(demoDelivery ? [
    {
      id: 'addr_1',
      title: 'Home (Primary)',
      recipient: 'Amina Bello',
      phone: '+234 803 123 4567',
      street: '14b Admiralty Way, Victoria Island',
      city: 'Lagos',
      state: 'Lagos State',
      isDefault: true,
    },
    {
      id: 'addr_2',
      title: 'Work Studio',
      recipient: 'Amina Bello',
      phone: '+234 803 123 4567',
      street: 'Plot 88, Commercial Avenue, Yaba',
      city: 'Lagos',
      state: 'Lagos State',
      isDefault: false,
    },
  ] : []);
  const [selectedAddressId, setSelectedAddressId] = useState('addr_1');

  useEffect(() => {
    if (!demoDelivery) {
      setAddresses([]);
      setSelectedAddressId(null);
    }
  }, [user.id]);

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
  const [toastMessage, setToastMessage] = useState(null);

  const showToast = (msg) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // Load Catalogue on Mount
  const loadCatalogueData = useCallback(async () => {
    const request = ++catalogueRequest.current;
    setIsLoadingCatalogue(true);
    const [categories, products] = await Promise.allSettled([fetchLiveCategories(), fetchLiveProducts({ pageSize: 24 })]);
    if (request !== catalogueRequest.current) return;
    setCategoryLoadFailed(categories.status === 'rejected');
    if (categories.status === 'fulfilled') setLiveCategories(categories.value);
    if (products.status === 'fulfilled') setLiveProducts(products.value.items);
    setIsLoadingCatalogue(false);
  }, []);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') void loadCatalogueData();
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

    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        setUser(mapAuthUser(session.user));
        setIsAuthenticated(true);
        void refreshOrders().catch(() => {});
        void refreshCustomerCare().catch(() => {});
      } else {
        setUser(GUEST_USER);
        setIsAuthenticated(false);
      }
      setAuthLoading(false);
    });

    // Listen for Auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setUser(mapAuthUser(session.user));
        setIsAuthenticated(true);
        void refreshOrders().catch(() => {});
        void refreshCustomerCare().catch(() => {});
      } else {
        setUser(GUEST_USER);
        setIsAuthenticated(false);
        setOrders([]);
        setTickets([]);
        setReturnRequests([]);
        setDisputes([]);
        setNotifications([]);
      }
    });

    return () => {
      subscription?.unsubscribe();
    };
  }, [loadCatalogueData, refreshCustomerCare, refreshOrders]);

  // Auth Methods (Supabase Powered with Local Fallback)
  const signIn = async (emailOrPhone, password) => {
    setAuthLoading(true);
    try {
      if (!emailOrPhone.includes('@')) throw new Error('Sign in with your email address.');
      const { data, error } = await supabase.auth.signInWithPassword({ email: emailOrPhone, password });
      if (error) throw error;
      if (!data?.user) throw new Error('Sign in did not return a user session.');
      setUser(mapAuthUser(data.user));
      setIsAuthenticated(true);
      await refreshOrders().catch(() => []);
      await refreshCustomerCare().catch(() => ({}));
      showToast('Signed in successfully');
      return { success: true };
    } catch (err) {
      showToast(err.message || 'Failed to sign in');
      return { success: false, error: err.message };
    } finally {
      setAuthLoading(false);
    }
  };

  const signUp = async (name, email, phone, password) => {
    setAuthLoading(true);
    try {
      if (!email.includes('@')) throw new Error('A valid email address is required.');
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: name, phone }, emailRedirectTo: `${process.env.EXPO_PUBLIC_ACCOUNT_URL || 'https://www.sellfastbuyfast.com'}/account-access.html` },
      });
      if (error) throw error;
      if (!data?.user) throw new Error('Account creation did not return a user.');
      setUser(mapAuthUser(data.user));
      setIsAuthenticated(Boolean(data.session));
      showToast(data.session ? 'Account created successfully' : 'Check your email to confirm your account');
      return { success: true, requiresEmailConfirmation: !data.session };
    } catch (err) {
      showToast(err.message || 'Failed to create account');
      return { success: false, error: err.message };
    } finally {
      setAuthLoading(false);
    }
  };

  const signOut = async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      // ignore
    }
    setUser(GUEST_USER);
    setIsAuthenticated(false);
    setOrders([]);
    setTickets([]);
    setReturnRequests([]);
    setDisputes([]);
    setNotifications([]);
    showToast('Signed out of account');
  };

  // Wishlist Methods
  const toggleWishlist = (product) => {
    setSavedProducts(previous => previous.some(item => item.id === product.id)
      ? previous.filter(item => item.id !== product.id)
      : [...previous, product]);
    showToast(wishlist.includes(product.id) ? 'Removed from Wishlist' : 'Added to Wishlist');
  };

  // Cart / Bag Methods with single-merchant enforcement
  const addToCart = (product, color, size, overrideConflict = false) => {
    if (cart.length > 0) {
      const currentMerchant = cart[0].product.merchantId || cart[0].product.merchant;
      if (currentMerchant !== (product.merchantId || product.merchant) && !overrideConflict) {
        // Trigger single-merchant conflict modal
        setPendingConflictProduct({ product, color, size });
        setIsMerchantConflictOpen(true);
        return false;
      }
    }

    const line = { product, quantity: 1, color: color || product.colors?.[0], size: size || product.sizes?.[0] };
    const key = bagLineKey(line);
    setCart(previous => previous.some(item => bagLineKey(item) === key)
      ? previous.map(item => bagLineKey(item) === key ? { ...line, quantity: item.quantity + 1 } : item)
      : [...previous, line]);
    showToast(`Added "${product.name}" to Bag`);
    return true;
  };

  const replaceCartWithProduct = () => {
    if (pendingConflictProduct) {
      const { product, color, size } = pendingConflictProduct;
      setCart([
        {
          product,
          quantity: 1,
          color: color || product.colors?.[0],
          size: size || product.sizes?.[0],
        },
      ]);
      setPendingConflictProduct(null);
      setIsMerchantConflictOpen(false);
      showToast(`Bag updated with items from "${product.merchant}"`);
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
  const addAddress = (newAddr) => {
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
    showToast('Address saved successfully');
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
    showToast('Default delivery address updated');
  };

  const cancelOrder = async (orderId, reason) => {
    try {
      await cancelOrderRequest(orderId, reason);
      await refreshOrders();
      showToast('Order cancelled');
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
      showToast('Return request submitted for review');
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
      showToast('Dispute opened for marketplace review');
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
        authLoading,
        signIn,
        signUp,
        signOut,
        liveCategories,
        liveProducts,
        isLoadingCatalogue,
        categoryLoadFailed,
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
        markNotificationRead,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
