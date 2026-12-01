import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { api, AuthUser, setOnUnauthorized } from '../services/api';

interface AuthContextType {
  user: AuthUser | null;
  loading: boolean;
  requiresAuth: boolean;
  hasUnclaimedOwner: boolean;
  ownerWorkoutCount: number;
  login: (identifier: string, password: string) => Promise<void>;
  register: (data: { username: string; email?: string; password: string }) => Promise<void>;
  claimOwner: (data: { username: string; email?: string; password: string }) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (data: {
    username?: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => Promise<string>;
  refreshAuth: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  requiresAuth: false,
  hasUnclaimedOwner: false,
  ownerWorkoutCount: 0,
  login: async () => {},
  register: async () => {},
  claimOwner: async () => {},
  logout: async () => {},
  updateProfile: async () => '',
  refreshAuth: async () => {},
});

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [requiresAuth, setRequiresAuth] = useState<boolean>(false);
  const [hasUnclaimedOwner, setHasUnclaimedOwner] = useState<boolean>(false);
  const [ownerWorkoutCount, setOwnerWorkoutCount] = useState<number>(0);

  const refreshAuth = useCallback(async () => {
    try {
      setLoading(true);
      const backend = await api.getBackendStatus(true);
      if (!backend.connected) {
        // Offline / static browser-only mode: no remote auth required
        setRequiresAuth(false);
        setUser(null);
        setHasUnclaimedOwner(false);
        setOwnerWorkoutCount(0);
        return;
      }

      setRequiresAuth(true);
      const status = await api.getAuthStatus();
      setUser(status.authenticated ? status.user : null);
      setHasUnclaimedOwner(Boolean(status.has_unclaimed_owner));
      setOwnerWorkoutCount(Number(status.owner_workout_count || 0));
    } catch {
      setRequiresAuth(false);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshAuth();
  }, [refreshAuth]);

  useEffect(() => {
    setOnUnauthorized(() => {
      setUser(null);
    });
    return () => setOnUnauthorized(null);
  }, []);

  const login = async (identifier: string, password: string) => {
    const res = await api.login(identifier, password);
    setUser(res.user);
  };

  const register = async (data: { username: string; email?: string; password: string }) => {
    const res = await api.register(data);
    setUser(res.user);
  };

  const claimOwner = async (data: { username: string; email?: string; password: string }) => {
    const res = await api.claimOwner(data);
    setUser(res.user);
    setHasUnclaimedOwner(false);
    setOwnerWorkoutCount(0);
  };

  const logout = async () => {
    await api.logout();
    setUser(null);
  };

  const updateProfile = async (data: {
    username?: string;
    email?: string;
    currentPassword?: string;
    newPassword?: string;
  }) => {
    const res = await api.updateProfile(data);
    setUser(res.user);
    return res.message;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        requiresAuth,
        hasUnclaimedOwner,
        ownerWorkoutCount,
        login,
        register,
        claimOwner,
        logout,
        updateProfile,
        refreshAuth,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
