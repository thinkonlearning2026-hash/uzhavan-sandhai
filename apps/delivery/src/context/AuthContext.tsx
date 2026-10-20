import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setAuthToken } from '../api/client';
import { getMe, updateMe, verifyOtp } from '../api/rider';
import { registerForPushNotifications } from '../lib/push';
import type { User } from '../types/api';

const TOKEN_KEY = 'fb_rider_token';

interface AuthContextValue {
  user: User | null;
  token: string | null;
  loading: boolean;
  loginWithOtp: (phone: string, code: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshMe: () => Promise<void>;
  updateProfile: (dto: { name?: string; email?: string }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(TOKEN_KEY);
        if (stored) {
          setAuthToken(stored);
          const me = await getMe();
          setToken(stored);
          setUser(me);
        }
      } catch {
        // Stored token is stale/invalid — fall back to the login screen.
        await AsyncStorage.removeItem(TOKEN_KEY);
        setAuthToken(null);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Covers both a fresh login and a restored session on app launch — either
  // way, once we know who's logged in, register this device for push
  // notifications so a new-delivery assignment can actually reach them.
  useEffect(() => {
    if (user) registerForPushNotifications();
  }, [user?.id]);

  const loginWithOtp = async (phone: string, code: string) => {
    const { token: newToken, user: newUser } = await verifyOtp(phone, code);
    await AsyncStorage.setItem(TOKEN_KEY, newToken);
    setAuthToken(newToken);
    setToken(newToken);
    setUser(newUser);
    return newUser;
  };

  const logout = async () => {
    await AsyncStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setToken(null);
    setUser(null);
  };

  const refreshMe = async () => {
    const me = await getMe();
    setUser(me);
  };

  const updateProfile = async (dto: { name?: string; email?: string }) => {
    const me = await updateMe(dto);
    setUser(me);
  };

  const value = useMemo(
    () => ({ user, token, loading, loginWithOtp, logout, refreshMe, updateProfile }),
    [user, token, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
