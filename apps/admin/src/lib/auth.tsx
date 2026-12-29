import React, { createContext, useContext, useRef, useState, useCallback } from 'react';
import type { FirebaseOptions } from 'firebase/app';
import { api } from './api';
import { confirmFirebaseCode, sendFirebaseCode } from './firebase-login';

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
  // Returns the dev-mode OTP code when there's no real SMS provider wired
  // in (never set in production) — see AuthService.requestOtp.
  requestOtp: (phone: string) => Promise<{ devCode?: string }>;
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

  const viaFirebase = useRef(false);

  const requestOtp = useCallback(async (phone: string) => {
    const method = await api.get<{ firebase: FirebaseOptions | null }>('/auth/login-method');
    viaFirebase.current = !!method.data.firebase;
    if (method.data.firebase) {
      await sendFirebaseCode(method.data.firebase, phone);
      return {};
    }
    const res = await api.post<{ sent: true; devCode?: string }>('/auth/otp/request', { phone });
    return { devCode: res.data.devCode };
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string) => {
    const res = viaFirebase.current
      ? await api.post('/auth/firebase', { idToken: await confirmFirebaseCode(phone, code) })
      : await api.post('/auth/otp/verify', { phone, code });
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
