import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { getOrCreateShopSessionId, notifySessionAuthenticated, notifySessionLogout } from '../utils/session';

const BACKEND_URL = (import.meta as any).env?.VITE_ECOMMERCE_API_URL || 'http://localhost:3001';
const TOKEN_STORAGE_KEY = 'shopsphere_customer_token';
const PROFILE_STORAGE_KEY = 'shopsphere_customer_profile';

export interface CustomerProfile {
  customerId: string;
  fullName: string;
  email: string;
  phone: string;
  accountType?: string;
  createdAt?: string;
  lastLoginAt?: string;
}

export interface SessionInfo {
  sessionId: string;
  customerId: string | null;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  phone: string;
  password: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  isInitialized: boolean;
  token: string | null;
  customerId: string | null;
  userName: string | null;
  customer: CustomerProfile | null;
  sessionId: string;
  session: SessionInfo;
  login: () => void;
  logout: () => void;
  loginWithCredentials: (email: string, password: string) => Promise<CustomerProfile>;
  registerAccount: (payload: RegisterPayload) => Promise<CustomerProfile>;
  updateProfile: (fullName: string, phone: string) => Promise<CustomerProfile>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  isAuthenticated: false,
  isInitialized: false,
  token: null,
  customerId: null,
  userName: null,
  customer: null,
  sessionId: '',
  session: { sessionId: '', customerId: null },
  login: () => {},
  logout: () => {},
  loginWithCredentials: async () => { throw new Error('AuthProvider not initialized'); },
  registerAccount: async () => { throw new Error('AuthProvider not initialized'); },
  updateProfile: async () => { throw new Error('AuthProvider not initialized'); },
  refreshProfile: async () => {},
});

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [sessionId] = useState<string>(() =>
    typeof window !== 'undefined' ? getOrCreateShopSessionId() : ''
  );
  const [token, setToken] = useState<string | null>(() =>
    typeof window !== 'undefined' ? localStorage.getItem(TOKEN_STORAGE_KEY) : null
  );
  const [customer, setCustomer] = useState<CustomerProfile | null>(() => {
    if (typeof window === 'undefined') return null;
    try {
      const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [isInitialized, setIsInitialized] = useState(false);

  const persistAuth = useCallback((nextToken: string, nextCustomer: CustomerProfile) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(nextCustomer));
    setToken(nextToken);
    setCustomer(nextCustomer);
    notifySessionAuthenticated(nextCustomer.customerId, 'CUSTOMER_PASSWORD');
  }, []);

  const clearAuth = useCallback(() => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    localStorage.removeItem(PROFILE_STORAGE_KEY);
    setToken(null);
    setCustomer(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    const storedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!storedToken) {
      clearAuth();
      setIsInitialized(true);
      return;
    }
    try {
      const res = await fetch(`${BACKEND_URL}/api/v1/auth/me`, {
        headers: {
          Authorization: `Bearer ${storedToken}`,
          'X-Session-ID': sessionId,
        },
      });
      if (!res.ok) {
        clearAuth();
      } else {
        const data = await res.json();
        if (data.customer) {
          persistAuth(storedToken, data.customer);
        }
      }
    } catch {
      // Keep cached profile temporarily if offline
    } finally {
      setIsInitialized(true);
    }
  }, [clearAuth, persistAuth, sessionId]);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const loginWithCredentials = async (email: string, password: string): Promise<CustomerProfile> => {
    const res = await fetch(`${BACKEND_URL}/api/v1/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-ID': sessionId,
      },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token || !data.customer) {
      throw new Error(data.message || 'Invalid email or password.');
    }
    persistAuth(data.token, data.customer);
    return data.customer;
  };

  const registerAccount = async (payload: RegisterPayload): Promise<CustomerProfile> => {
    const res = await fetch(`${BACKEND_URL}/api/v1/auth/register`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Session-ID': sessionId,
      },
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.token || !data.customer) {
      throw new Error(data.message || 'Could not create account.');
    }
    persistAuth(data.token, data.customer);
    return data.customer;
  };

  const updateProfile = async (fullName: string, phone: string): Promise<CustomerProfile> => {
    if (!token) throw new Error('Please sign in first.');
    const res = await fetch(`${BACKEND_URL}/api/v1/auth/profile`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'X-Session-ID': sessionId,
      },
      body: JSON.stringify({ fullName, phone }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data.customer) {
      throw new Error(data.message || 'Failed to update profile.');
    }
    localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(data.customer));
    setCustomer(data.customer);
    return data.customer;
  };

  const login = () => {
    window.location.assign('/login');
  };

  const logout = () => {
    notifySessionLogout();
    clearAuth();
  };

  const isAuthenticated = Boolean(token && customer);
  const customerId = customer?.customerId || null;
  const userName = customer?.fullName || null;
  const session: SessionInfo = { sessionId, customerId };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        isInitialized,
        token,
        customerId,
        userName,
        customer,
        sessionId,
        session,
        login,
        logout,
        loginWithCredentials,
        registerAccount,
        updateProfile,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
