import AsyncStorage from '@react-native-async-storage/async-storage';
import { apiRequest } from './apiClient';
import { fetchByIds } from './catalogService';
import { restoreShopping } from './shopperState';
import { createShoppingStorage } from './shoppingStorage';

export const shoppingStorage = createShoppingStorage(AsyncStorage);
export const readAccount = owner => apiRequest('/v1/shopping/me', { owner, timeoutMs: 4800 });
export const saveAccount = (owner, revision, snapshot) =>
  apiRequest('/v1/shopping/me', { owner, method: 'PUT', body: { revision, snapshot } });

export async function openShopping(owner, accountOnly = false) {
  const local = await shoppingStorage.load(owner);
  if (!accountOnly && local?.dirty) return local;
  try {
    const { revision, snapshot } = await readAccount(owner);
    if (!Number.isInteger(revision)) throw new Error('Shopping service unavailable');
    if (snapshot) {
      const items = await fetchByIds([...snapshot.saved, ...snapshot.recent, ...snapshot.cart.map(line => line.productId)]);
      return { ...restoreShopping(snapshot, items), revision };
    }
    if (accountOnly) return { revision: 0 };
    if (local) return { ...local, revision: 0, dirty: true };
    return { revision: 0 };
  } catch (error) {
    if (accountOnly) throw error;
    return { ...local, offline: true };
  }
}
