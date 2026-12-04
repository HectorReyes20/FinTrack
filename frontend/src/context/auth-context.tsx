"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { authService } from "@/services/auth-service";
import { useTheme } from "@/context/theme-context";
import type { User, UserCreate, UserLogin } from "@/types/api";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  login: (credentials: UserLogin) => Promise<User>;
  register: (payload: UserCreate & { displayName?: string }) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<User | null>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const router = useRouter();
  const pathname = usePathname();
  const { updatePreferences } = useTheme();

  const refreshUser = useCallback(async (): Promise<User | null> => {
    try {
      const currentUser = await authService.getCurrentUser();
      setUser(currentUser);
      return currentUser;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  useEffect(() => {
    const handleUnauthorized = () => {
      setUser(null);
      if (pathname.startsWith("/dashboard")) {
        router.replace("/login");
      }
    };
    window.addEventListener("fintrack:unauthorized", handleUnauthorized);
    return () => {
      window.removeEventListener("fintrack:unauthorized", handleUnauthorized);
    };
  }, [pathname, router]);

  const login = useCallback(
    async (credentials: UserLogin): Promise<User> => {
      const { user: loggedUser } = await authService.login(credentials);
      setUser(loggedUser);
      return loggedUser;
    },
    []
  );

  const register = useCallback(
    async (
      payload: UserCreate & { displayName?: string }
    ): Promise<User> => {
      const { user: registeredUser } = await authService.register({
        email: payload.email,
        password: payload.password,
      });
      if (payload.displayName?.trim()) {
        updatePreferences({ displayName: payload.displayName.trim() });
      }
      setUser(registeredUser);
      return registeredUser;
    },
    [updatePreferences]
  );

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } finally {
      setUser(null);
      router.replace("/login");
    }
  }, [router]);

  const value = useMemo(
    () => ({
      user,
      isLoading,
      login,
      register,
      logout,
      refreshUser,
    }),
    [user, isLoading, login, register, logout, refreshUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth debe utilizarse dentro de un AuthProvider");
  }
  return ctx;
}
