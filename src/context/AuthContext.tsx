import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { apiRequest } from '../lib/apiClient.ts';
import type { User } from '../types.ts';

interface AdminStatus {
  needsBootstrap: boolean;
  defaultUsername: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  adminStatus: AdminStatus;
  loading: boolean;
  login: (username: string, password: string, expectedRole?: 'ADMIN' | 'USER') => Promise<User>;
  bootstrapAdmin: (username: string, password: string, requirePasswordChange: boolean) => Promise<User>;
  register: (payload: { username: string; password: string; fullName: string; email: string; phone: string }) => Promise<User>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<User>;
  updateLocalUser: (user: User, newToken?: string) => void;
  logout: () => Promise<void>;
  refreshAdminStatus: () => Promise<void>;
  apiFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Token kept strictly in React memory (never localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [adminStatus, setAdminStatus] = useState<AdminStatus>({
    needsBootstrap: false,
    defaultUsername: 'Guryasamo',
  });
  const [loading, setLoading] = useState(true);

  const refreshAdminStatus = useCallback(async () => {
    try {
      const res = await apiRequest('/api/auth/admin-status');
      if (res.ok) {
        const data = (await res.json()) as AdminStatus;
        setAdminStatus(data);
      }
    } catch {
      // Ignore network hiccup
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAdminStatus();
  }, [refreshAdminStatus]);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (token) {
        headers.set('Authorization', `Bearer ${token}`);
      }
      if (!(init.body instanceof FormData) && !headers.has('Content-Type') && init.body) {
        headers.set('Content-Type', 'application/json');
      }
      return apiRequest(url, { ...init, headers });
    },
    [token]
  );

  const login = useCallback(async (username: string, password: string, expectedRole?: 'ADMIN' | 'USER') => {
    const res = await apiRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, expectedRole }),
    });
    const data = (await res.json()) as { token?: string; user?: User; error?: string };
    if (!res.ok || !data.token || !data.user) {
      throw new Error(data.error || 'Authentication failed.');
    }
    setToken(data.token);
    setUser(data.user);
    return data.user;
  }, []);

  const bootstrapAdmin = useCallback(async (username: string, password: string, requirePasswordChange: boolean) => {
    const res = await apiRequest('/api/auth/bootstrap-admin', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, requirePasswordChange }),
    });
    const data = (await res.json()) as { token?: string; user?: User; error?: string };
    if (!res.ok || !data.token || !data.user) {
      throw new Error(data.error || 'Unable to initialize administrator.');
    }
    setToken(data.token);
    setUser(data.user);
    setAdminStatus((prev) => ({ ...prev, needsBootstrap: false }));
    return data.user;
  }, []);

  const register = useCallback(
    async (payload: { username: string; password: string; fullName: string; email: string; phone: string }) => {
      const res = await apiRequest('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { token?: string; user?: User; error?: string };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'Registration failed.');
      }
      setToken(data.token);
      setUser(data.user);
      return data.user;
    },
    []
  );

  const changePassword = useCallback(
    async (currentPassword: string, newPassword: string) => {
      const res = await apiFetch('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json()) as { token?: string; user?: User; error?: string };
      if (!res.ok || !data.token || !data.user) {
        throw new Error(data.error || 'Failed to update password.');
      }
      setToken(data.token);
      setUser(data.user);
      return data.user;
    },
    [apiFetch]
  );

  const updateLocalUser = useCallback((updatedUser: User, newToken?: string) => {
    setUser(updatedUser);
    if (newToken) setToken(newToken);
  }, []);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await apiFetch('/api/auth/logout', { method: 'POST' });
      }
    } finally {
      setToken(null);
      setUser(null);
    }
  }, [apiFetch, token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        adminStatus,
        loading,
        login,
        bootstrapAdmin,
        register,
        changePassword,
        updateLocalUser,
        logout,
        refreshAdminStatus,
        apiFetch,
      }}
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
