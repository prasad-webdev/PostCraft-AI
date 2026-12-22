'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { UserSummary } from '@postcraft/shared';
import { apiRequest } from '@/lib/api';

interface AuthContextValue {
  user: UserSummary | null;
  isLoading: boolean;
  refreshUser: () => Promise<void>;
  setSession: (user: UserSummary, accessToken: string) => void;
  logout: () => Promise<void>;
}

const AuthContext = React.createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = React.useState<UserSummary | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const router = useRouter();

  const refreshUser = React.useCallback(async () => {
    try {
      const me = await apiRequest<UserSummary>('/auth/me');
      setUser(me);
    } catch {
      setUser(null);
      if (typeof window !== 'undefined') {
        localStorage.removeItem('postcraft_access_token');
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const setSession = React.useCallback((nextUser: UserSummary, accessToken: string) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('postcraft_access_token', accessToken);
    }
    setUser(nextUser);
    setIsLoading(false);
  }, []);

  const logout = React.useCallback(async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // Clear client state even if server cookie clear fails
    }
    if (typeof window !== 'undefined') {
      localStorage.removeItem('postcraft_access_token');
    }
    setUser(null);
    router.push('/login');
  }, [router]);

  return (
    <AuthContext.Provider value={{ user, isLoading, refreshUser, setSession, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
