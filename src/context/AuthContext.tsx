'use client';

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

export type PendingAuthAction =
  | { type: 'none' }
  | { type: 'subscribe'; planId: string }
  | { type: 'unlock-menu' }
  | { type: 'account' };

export interface AuthSessionUser {
  id: string;
  fullName: string;
  displayName?: string;
  mobileNumber: string;
  email?: string;
  dob?: string;
  address?: string;
  selectedAddress?: string;
  addresses?: string[];
  location?: string;
  locality?: string;
  plan?: string;
  currentPlan?: string;
  planDurationDays?: number;
  startDate?: string;
  purchaseDate?: string;
  paymentStatus?: string;
  paymentAmount?: string;
  orderStatus?: string;
  requestedMeals?: string[];
  subscriptionHistory?: any[];
  consecutiveMonths?: number;
  activeTillDisplay?: string;
  subscriptionStatus?: string;
  isVerified: boolean;
  isDemo?: boolean;
  readOnly?: boolean;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  role: 'visitor' | 'subscriber' | 'demo' | 'corporate_manager' | 'admin';
  loading: boolean;
  isLoginOpen: boolean;
  pendingAction: PendingAuthAction;
  openLogin: (action?: PendingAuthAction, returnTo?: string) => void;
  closeLogin: () => void;
  clearPendingAction: () => void;
  refreshSession: () => Promise<AuthSessionUser | null>;
  logout: () => Promise<void>;
  setAuthenticatedUser: (u: AuthSessionUser, role?: AuthContextValue['role']) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [role, setRole] = useState<AuthContextValue['role']>('visitor');
  const [loading, setLoading] = useState(true);
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState<PendingAuthAction>({ type: 'none' });
  const openerRef = useRef<HTMLElement | null>(null);

  const refreshSession = useCallback(async (): Promise<AuthSessionUser | null> => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      const data = await res.json();
      if (data?.authenticated && data.userProfile) {
        setUser(data.userProfile);
        setRole(data.role || 'subscriber');
        try {
          localStorage.setItem('stuvvy_user', JSON.stringify(data.userProfile));
        } catch {}
        return data.userProfile;
      }
      setUser(null);
      setRole('visitor');
      return null;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshSession();

    if (typeof window !== 'undefined') {
      const sp = new URLSearchParams(window.location.search);
      if (sp.get('login') === '1') {
        setIsLoginOpen(true);
      }
    }
  }, [refreshSession]);

  const openLogin = useCallback((action: PendingAuthAction = { type: 'none' }) => {
    if (typeof document !== 'undefined') {
      openerRef.current = document.activeElement as HTMLElement | null;
    }
    setPendingAction(action);
    setIsLoginOpen(true);
  }, []);

  const closeLogin = useCallback(() => {
    setIsLoginOpen(false);
    setTimeout(() => {
      try {
        openerRef.current?.focus?.();
      } catch {}
    }, 60);
  }, []);

  const clearPendingAction = useCallback(() => {
    setPendingAction({ type: 'none' });
  }, []);

  const setAuthenticatedUser = useCallback(
    (u: AuthSessionUser, nextRole: AuthContextValue['role'] = 'subscriber') => {
      setUser(u);
      setRole(nextRole);
      try {
        localStorage.setItem('stuvvy_user', JSON.stringify(u));
      } catch {}
    },
    []
  );

  const logout = useCallback(async () => {
    try {
      await fetch('/api/auth/session', { method: 'DELETE' });
    } catch {}
    setUser(null);
    setRole('visitor');
    setPendingAction({ type: 'none' });
    try {
      localStorage.removeItem('stuvvy_user');
    } catch {}
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        role,
        loading,
        isLoginOpen,
        pendingAction,
        openLogin,
        closeLogin,
        clearPendingAction,
        refreshSession,
        logout,
        setAuthenticatedUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
