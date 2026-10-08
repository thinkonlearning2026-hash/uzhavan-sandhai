import React, { createContext, useContext, useState, useCallback } from 'react';
import { api } from './api';

export type Role = 'CUSTOMER' | 'ADMIN' | 'STAFF' | 'RIDER' | 'BILLING';

export interface AdminUser {
  id: string;
  phone: string;
  name: string | null;
  email: string | null;
  role: Role;
  storeId: string | null;
}

interface AuthContextValue {
  user: AdminUser | null;
  token: string | null;
  requestOtp: (phone: string) => Promise<void>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  logout: () => void;
  updateUser: (patch: Partial<AdminUser>) => void;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('fb_admin_token'));
  const [user, setUser] = useState<AdminUser | null>(() => {
    const raw = localStorage.getItem('fb_admin_user');
    return raw ? JSON.parse(raw) : null;
  });

  const requestOtp = useCallback(async (phone: string) => {
    await api.post('/auth/otp/request', { phone });
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const res = await api.post('/auth/otp/verify', { phone, code });
    const { token: t, user: u } = res.data;
    localStorage.setItem('fb_admin_token', t);
    localStorage.setItem('fb_admin_user', JSON.stringify(u));
    setToken(t);
    setUser(u);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem('fb_admin_token');
    localStorage.removeItem('fb_admin_user');
    setToken(null);
    setUser(null);
  }, []);

  // Patches the cached user (e.g. after editing name/email on the Profile
  // page) so the sidebar/header reflect the change without a re-login.
  const updateUser = useCallback((patch: Partial<AdminUser>) => {
    setUser((prev) => {
      if (!prev) return prev;
      const next = { ...prev, ...patch };
      localStorage.setItem('fb_admin_user', JSON.stringify(next));
      return next;
    });
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, requestOtp, verifyOtp, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
