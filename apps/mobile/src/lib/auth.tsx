import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { api, getToken, setToken } from './api';
import type { User } from './types';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: Record<string, unknown>) => Promise<User>;
  logout: () => Promise<void>;
  acceptTerms: () => Promise<User>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const token = await getToken();
      if (!token) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const d = await api.me();
        if (mounted) setUser(d.user);
      } catch {
        await setToken(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const d = await api.login({ email, password });
    await setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const register = useCallback(async (payload: Record<string, unknown>) => {
    const d = await api.register(payload);
    await setToken(d.token);
    setUser(d.user);
    return d.user;
  }, []);

  const logout = useCallback(async () => {
    await setToken(null);
    setUser(null);
  }, []);

  const acceptTerms = useCallback(async () => {
    const d = await api.acceptTerms();
    setUser(d.user);
    return d.user;
  }, []);

  const refreshUser = useCallback(async () => {
    const d = await api.me();
    setUser(d.user);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout, acceptTerms, refreshUser }),
    [user, loading, login, register, logout, acceptTerms, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
