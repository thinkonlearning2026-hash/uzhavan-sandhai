import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, loadToken, setToken } from './api';
import { registerForPushNotifications } from './push';
import { User } from './types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  // Returns the dev-mode OTP code when there's no real SMS provider wired
  // in (never set in production) — see AuthService.requestOtp.
  requestOtp: (phone: string) => Promise<{ devCode?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateMe: (data: { name?: string; email?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const token = await loadToken();
      if (token) {
        try {
          const me = await api.get<User>('/auth/me');
          setUser(me);
        } catch {
          await setToken(null);
        }
      }
      setLoading(false);
    })();
  }, []);

  // Covers both a fresh login and a restored session on app launch — once
  // we know who's logged in, register this device for push notifications
  // so order-status updates can actually reach them.
  useEffect(() => {
    if (user) registerForPushNotifications();
  }, [user?.id]);

  const requestOtp = useCallback(async (phone: string) => {
    const res = await api.post<{ sent: true; devCode?: string }>('/auth/otp/request', { phone }, false);
    return { devCode: res.devCode };
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const res = await api.post<{ token: string; user: User }>(
      '/auth/otp/verify',
      { phone, code },
      false,
    );
    await setToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    await setToken(null);
    setUser(null);
  }, []);

  const refreshMe = useCallback(async () => {
    const me = await api.get<User>('/auth/me');
    setUser(me);
  }, []);

  const updateMe = useCallback(async (data: { name?: string; email?: string }) => {
    const me = await api.patch<User>('/auth/me', data);
    setUser(me);
  }, []);

  return (
    <AuthContext.Provider
      value={{ user, loading, requestOtp, verifyOtp, logout, refreshMe, updateMe }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
