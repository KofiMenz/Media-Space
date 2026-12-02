import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, getToken, setToken } from './api.js';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api.me()
      .then((d) => setUser(d.user))
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (email, password) => {
    const d = await api.login({ email, password });
    setToken(d.token); setUser(d.user); return d.user;
  }, []);

  const register = useCallback(async (payload) => {
    const d = await api.register(payload);
    setToken(d.token); setUser(d.user); return d.user;
  }, []);

  const logout = useCallback(() => { setToken(null); setUser(null); }, []);

  const acceptTerms = useCallback(async () => {
    const d = await api.acceptTerms();
    setUser(d.user);
    return d.user;
  }, []);

  return <AuthCtx.Provider value={{ user, loading, login, register, logout, acceptTerms }}>{children}</AuthCtx.Provider>;
}

export const useAuth = () => useContext(AuthCtx);
