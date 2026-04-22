import React, { createContext, useContext, useEffect, useState, useMemo, useCallback } from "react";
import type { User } from "@/domain/entities/User";
import type { UserRole } from "@/domain/value-objects/UserRole";
import type { AuthRepository } from "@/domain/repositories/AuthRepository";
import { createSignInWithEmailUseCase, createSignOutUseCase } from "@/use-cases/auth";
import { FirebaseAuthRepository } from "@/data/repositories/FirebaseAuthRepository";

interface AuthContextValue {
  user: User | null;
  isLoading: boolean;
  error: string | null;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  role: UserRole | null;
  clinicId: string | null;
  isSuperAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const authRepo: AuthRepository = new FirebaseAuthRepository();
const signInEmail = createSignInWithEmailUseCase(authRepo);
const signOutUC = createSignOutUseCase(authRepo);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = authRepo.onAuthStateChanged((u) => {
      setUser(u);
      setIsLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleSignInWithEmail = useCallback(async (email: string, password: string) => {
    setError(null);
    setIsLoading(true);
    try {
      const u = await signInEmail(email, password);
      setUser(u);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Sign in failed");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const handleSignOut = useCallback(async () => {
    await signOutUC();
    setUser(null);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      isLoading,
      error,
      signInWithEmail: handleSignInWithEmail,
      signOut: handleSignOut,
      role: user?.role ?? null,
      clinicId: user?.clinicId ?? null,
      isSuperAdmin: user?.role === "superadmin",
    }),
    [user, isLoading, error, handleSignInWithEmail, handleSignOut]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
