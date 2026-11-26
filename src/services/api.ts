import axios from 'axios';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
  headers: {
    'Content-Type': 'application/json',
  },
});

const TOKEN_STORAGE_KEY = 'optivision_auth_token';

let currentInstanceHeader: string | null = null;
let currentStoreHeader: string | null = null;
let memoryAuthToken: string | null = null;

function readStoredToken(): string | null {
  if (memoryAuthToken) return memoryAuthToken;
  try {
    return sessionStorage.getItem(TOKEN_STORAGE_KEY) || localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null, rememberMe = true) {
  memoryAuthToken = token;
  try {
    if (!token) {
      sessionStorage.removeItem(TOKEN_STORAGE_KEY);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    } else if (rememberMe) {
      localStorage.setItem(TOKEN_STORAGE_KEY, token);
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
      localStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage access errors in restricted frames
  }
}

export function setApiContextHeaders(instanceId: string | null, storeId: string | null) {
  currentInstanceHeader = instanceId;
  currentStoreHeader = storeId;
}

api.interceptors.request.use((config) => {
  const token = readStoredToken();
  if (token && !config.headers['Authorization']) {
    config.headers['Authorization'] = `Bearer ${token}`;
  }
  if (currentInstanceHeader) {
    config.headers['x-instance-id'] = currentInstanceHeader;
  }
  if (currentStoreHeader) {
    config.headers['x-store-id'] = currentStoreHeader;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = String(error?.config?.url || '');
    if (status === 401 && !url.includes('/auth/login')) {
      setAuthToken(null);
    }
    return Promise.reject(error);
  }
);

export function getApiError(err: any): string {
  return (
    err?.response?.data?.error ||
    err?.message ||
    'Une erreur est survenue lors de la communication avec le serveur.'
  );
}
