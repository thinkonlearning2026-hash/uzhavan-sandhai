import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { api, getToken, setToken } from '../lib/api';
import { User } from '../lib/types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isLoggedIn: boolean;
  // Returns the dev-mode OTP code when there's no real SMS provider wired
  // in (never set in production) — see AuthService.requestOtp.
  requestOtp: (phone: string) => Promise<{ devCode?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<User>;
  logout: () => void;
  refreshMe: () => Promise<void>;
  updateProfile: (data: { name?: string; email?: string }) => Promise<User>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    if (!getToken()) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await api.get<User>('/auth/me');
      setUser(me);
    } catch {
      setToken(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function requestOtp(phone: string) {
    const res = await api.post<{ sent: true; devCode?: string }>('/auth/otp/request', { phone }, false);
    return { devCode: res.devCode };
  }

  async function verifyOtp(phone: string, code: string) {
    const res = await api.post<{ token: string; user: User }>(
      '/auth/otp/verify',
      { phone, code },
      false,
    );
    setToken(res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    setToken(null);
    setUser(null);
  }

  async function updateProfile(data: { name?: string; email?: string }) {
    const updated = await api.patch<User>('/auth/me', data);
    setUser(updated);
    return updated;
  }

  return (
    <AuthContext.Provider
      value={{ user, loading, isLoggedIn: !!user, requestOtp, verifyOtp, logout, refreshMe, updateProfile }}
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
