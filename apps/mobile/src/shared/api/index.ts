import * as SecureStore from 'expo-secure-store';
import { createApiClient, type TokenStorage } from './client';
import { API_BASE } from '../config';

const KEY = 'hessa.refreshToken';

/** Refresh token in the OS keystore (Keychain / Android Keystore). */
export const secureTokenStorage: TokenStorage = {
  getRefresh: () => SecureStore.getItemAsync(KEY),
  setRefresh: async (t) => {
    if (t) await SecureStore.setItemAsync(KEY, t);
    else await SecureStore.deleteItemAsync(KEY);
  },
};

export const client = createApiClient({ baseUrl: API_BASE, storage: secureTokenStorage });
export const api = client.api;
export { HttpError, errorMessage } from './client';
