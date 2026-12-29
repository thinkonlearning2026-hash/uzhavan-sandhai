import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, ApiError, loadToken, setSessionEndedHandler, setToken } from './api';
import { confirmFirebaseCode, sendFirebaseCode } from './firebase-login';
import { registerForPushNotifications } from './push';
import { User } from './types';

// The last known profile, so opening the app without a connection doesn't
// look like being logged out.
const USER_KEY = 'fresh_basket_user';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  // Returns the dev-mode OTP code when there's no real SMS provider wired
  // in (never set in production) — see AuthService.requestOtp.
  requestOtp: (phone: string) => Promise<{ devCode?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  logout: () => Promise<void>;
  deleteAccount: () => Promise<void>;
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
        } catch (err) {
          if (err instanceof ApiError && err.status === 401) {
            await setToken(null);
          } else {
            const saved = await AsyncStorage.getItem(USER_KEY);
            if (saved) setUser(JSON.parse(saved));
          }
        }
      }
      setLoading(false);
    })();
  }, []);

  useEffect(() => {
    if (loading) return;
    if (user) AsyncStorage.setItem(USER_KEY, JSON.stringify(user)).catch(() => {});
    else AsyncStorage.removeItem(USER_KEY).catch(() => {});
  }, [user, loading]);

  useEffect(() => {
    setSessionEndedHandler(() => {
      setToken(null);
      setUser(null);
    });
    return () => setSessionEndedHandler(null);
  }, []);

  // Covers both a fresh login and a restored session on app launch — once
  // we know who's logged in, register this device for push notifications
  // so order-status updates can actually reach them.
  useEffect(() => {
    if (user) registerForPushNotifications();
  }, [user?.id]);

  const viaFirebase = useRef(false);

  const requestOtp = useCallback(async (phone: string) => {
    const { firebase } = await api.get<{ firebase: object | null }>('/auth/login-method');
    viaFirebase.current = !!firebase;
    if (firebase) {
      await sendFirebaseCode(phone);
      return {};
    }
    const res = await api.post<{ sent: true; devCode?: string }>('/auth/otp/request', { phone }, false);
    return { devCode: res.devCode };
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const res = viaFirebase.current
      ? await api.post<{ token: string; user: User }>(
          '/auth/firebase',
          { idToken: await confirmFirebaseCode(phone, code) },
          false,
        )
      : await api.post<{ token: string; user: User }>('/auth/otp/verify', { phone, code }, false);
    await setToken(res.token);
    setUser(res.user);
  }, []);

  const logout = useCallback(async () => {
    // Otherwise the next person to use this phone gets this account's
    // order notifications. Logging out still works without a connection.
    await api.patch('/auth/me/push-token', { pushToken: '' }).catch(() => {});
    await setToken(null);
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async () => {
    await api.delete('/auth/me');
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
      value={{ user, loading, requestOtp, verifyOtp, logout, deleteAccount, refreshMe, updateMe }}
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
