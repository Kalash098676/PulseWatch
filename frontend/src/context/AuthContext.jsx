import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, setSessionExpiredHandler, tokenStore } from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  // If a token was saved earlier, wait for the server to confirm it.
  const [loading, setLoading] = useState(() => Boolean(tokenStore.get()));

  const logout = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(logout);
    if (!tokenStore.get()) return;

    api('/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => {}) // an invalid token is already cleared by the handler above
      .finally(() => setLoading(false));
  }, [logout]);

  async function authenticate(path, form) {
    const data = await api(path, { method: 'POST', body: form });
    tokenStore.set(data.token);
    setUser(data.user);
  }

  const value = {
    user,
    loading,
    login: (form) => authenticate('/auth/login', form),
    signup: (form) => authenticate('/auth/signup', form),
    logout,
  };

  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  return useContext(AuthContext);
}
