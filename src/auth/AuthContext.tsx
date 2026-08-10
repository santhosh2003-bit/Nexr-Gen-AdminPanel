import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { authApi } from '@/services/api';
import { setTokens, setUnauthorizedHandler, hasSession } from '@/services/apiClient';
import type { AuthUser } from '@/services/types';

interface AuthState {
  user: AuthUser | null;
  ready: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthState | null>(null);

/** True when the user has the admin role. */
export function isAdmin(user: AuthUser | null) {
  return Boolean(user?.roles?.includes('admin'));
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    // Log out on unrecoverable 401s from anywhere in the app.
    setUnauthorizedHandler(() => {
      setTokens(null);
      setUser(null);
    });

    (async () => {
      if (hasSession()) {
        try {
          setUser(await authApi.me());
        } catch {
          setTokens(null);
        }
      }
      setReady(true);
    })();
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user,
      ready,
      login: async (email, password) => {
        const res = await authApi.login(email, password);
        // Admin panel is admin-only — reject non-admin accounts before storing tokens.
        if (!res.user.roles?.includes('admin')) {
          throw new Error('This account does not have admin access.');
        }
        setTokens({ accessToken: res.accessToken, refreshToken: res.refreshToken });
        setUser(res.user);
      },
      logout: async () => {
        try {
          await authApi.logout();
        } catch {
          /* ignore */
        }
        setTokens(null);
        setUser(null);
      },
    }),
    [user, ready],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
