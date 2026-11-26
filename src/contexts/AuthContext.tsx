import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setApiContextHeaders, setAuthToken } from '../services/api';

export interface AuthUser {
  _id: string;
  username: string;
  email: string;
  fullName: string;
  role: string;
  instanceId: string;
  storeIds: string[];
  defaultStoreId: string;
  effectivePermissions: string[];
}

interface AuthContextValue {
  user: AuthUser | null;
  instance: any;
  allInstances: any[];
  stores: any[];
  settings: any;
  activeInstanceId: string | null;
  activeStoreId: string;
  loading: boolean;
  login: (identifier: string, password: string, rememberMe?: boolean) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  switchInstance: (instanceId: string) => Promise<void>;
  setActiveStoreId: (storeId: string) => void;
  hasPermission: (moduleKey: string) => boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [instance, setInstance] = useState<any>(null);
  const [allInstances, setAllInstances] = useState<any[]>([]);
  const [stores, setStores] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [activeInstanceId, setActiveInstanceId] = useState<string | null>(null);
  const [activeStoreId, setActiveStoreIdState] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
      setInstance(data.instance);
      setStores(data.stores || []);
      setSettings(data.settings);
      setAllInstances(data.allInstances || []);
      setActiveInstanceId(data.activeInstanceId || data.user.instanceId);
    } catch {
      setUser(null);
      setInstance(null);
      setStores([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = async (identifier: string, password: string, rememberMe = false) => {
    const { data } = await api.post('/auth/login', { identifier, password, rememberMe });
    if (data.token) {
      setAuthToken(data.token, rememberMe);
    }
    const instId = data.activeInstanceId || data.user.instanceId;
    setApiContextHeaders(instId, 'ALL');
    setActiveInstanceId(instId);
    setActiveStoreIdState('ALL');
    setUser(data.user);
    setInstance(data.instance);
    setStores(data.stores || []);
    setSettings(data.settings);
    setAllInstances(data.allInstances || []);
    setLoading(false);
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      setAuthToken(null);
      setApiContextHeaders(null, null);
      setUser(null);
      setInstance(null);
      setStores([]);
      setAllInstances([]);
      setActiveInstanceId(null);
    }
  };

  const switchInstance = async (instanceId: string) => {
    setApiContextHeaders(instanceId, 'ALL');
    setActiveInstanceId(instanceId);
    setActiveStoreIdState('ALL');
    await refreshMe();
  };

  const setActiveStoreId = (storeId: string) => {
    setActiveStoreIdState(storeId);
    setApiContextHeaders(activeInstanceId, storeId);
  };

  const hasPermission = (moduleKey: string) => {
    if (!user) return false;
    if (user.role === 'SUPER_ADMIN') return true;
    return user.effectivePermissions?.includes(moduleKey) || false;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        instance,
        allInstances,
        stores,
        settings,
        activeInstanceId,
        activeStoreId,
        loading,
        login,
        logout,
        refreshMe,
        switchInstance,
        setActiveStoreId,
        hasPermission,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
