import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ApiError, setAuthToken, setSessionEndedHandler } from '../api/client';
import { getMe, registerPushToken, setOnline, updateMe, verifyOtp } from '../api/rider';
import { stopTracking, TOKEN_KEY } from '../lib/tracking';
import { registerForPushNotifications } from '../lib/push';
import type { User } from '../types/api';

// The last known profile, so opening the app without a connection doesn't
// log the rider out mid-delivery.
const USER_KEY = 'fb_rider_user';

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

  // Clears this phone's login without asking the server anything.
  const endSession = async () => {
    await stopTracking().catch(() => {});
    await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    setAuthToken(null);
    setToken(null);
    setUser(null);
  };

  useEffect(() => {
    setSessionEndedHandler(() => {
      endSession();
    });
    return () => setSessionEndedHandler(null);
  }, []);

  useEffect(() => {
    if (user) AsyncStorage.setItem(USER_KEY, JSON.stringify(user)).catch(() => {});
  }, [user]);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(TOKEN_KEY);
        if (stored) {
          setAuthToken(stored);
          setToken(stored);
          setUser(await getMe());
        }
      } catch (err) {
        if (err instanceof ApiError && err.status === 401) {
          await endSession();
        } else {
          const saved = await AsyncStorage.getItem(USER_KEY);
          if (saved) setUser(JSON.parse(saved));
        }
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  // Covers both a fresh login and a restored session on app launch — either
  // way, once we know who's logged in, register this device for push
  // notifications so a new-delivery assignment can actually reach them.
  useEffect(() => {
    if (user?.role === 'RIDER') registerForPushNotifications();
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
    // Go offline first, or new orders keep being given to someone who has
    // gone home. Logging out still works without a connection.
    await stopTracking().catch(() => {});
    if (user?.role === 'RIDER') {
      await Promise.allSettled([setOnline({ online: false }), registerPushToken('')]);
    }
    await endSession();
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
