import { createContext, useContext, useMemo, useState, type ReactNode } from 'react';
import { api, clearSession, getStoredUser, getToken, setSession } from './api';
import type { AuthUserInfo } from './types';

interface AuthContextValue {
  user: AuthUserInfo | null;
  token: string | null;
  // Returns the dev-mode OTP code when there's no real SMS provider wired
  // in (never set in production) — see AuthService.requestOtp.
  // askAdmin means no code is sent: the admin makes one on the Staff page.
  requestOtp: (phone: string) => Promise<{ devCode?: string; askAdmin?: boolean }>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUserInfo | null>(() => getStoredUser<AuthUserInfo>());
  const [token, setToken] = useState<string | null>(() => getToken());

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      requestOtp: async (phone: string) => {
        const { firebase } = await api.get<{ firebase: object | null }>('/auth/login-method');
        if (firebase) return { askAdmin: true };
        const res = await api.post<{ sent: true; devCode?: string }>('/auth/otp/request', { phone });
        return { devCode: res.devCode };
      },
      verifyOtp: async (phone: string, code: string) => {
        const res = await api.post<{ token: string; user: AuthUserInfo }>('/auth/otp/verify', {
          phone,
          code,
        });
        setSession(res.token, res.user);
        setToken(res.token);
        setUser(res.user);
      },
      logout: () => {
        clearSession();
        setToken(null);
        setUser(null);
      },
    }),
    [user, token],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
