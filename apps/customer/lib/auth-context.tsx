import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, loadToken, setToken } from './api';
import { User } from './types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  requestOtp: (phone: string) => Promise<void>;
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

  const requestOtp = useCallback(async (phone: string) => {
    await api.post('/auth/otp/request', { phone }, false);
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
