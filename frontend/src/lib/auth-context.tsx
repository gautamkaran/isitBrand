"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  getMe,
  loginAccount,
  logoutAccount,
  registerAccount,
  type AuthUser,
} from "./api-client";

type AuthStatus = "loading" | "authenticated" | "anonymous";

export interface AuthContextValue {
  user: AuthUser | null;
  status: AuthStatus;
  refresh: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const anonymousAuth: AuthContextValue = {
  user: null,
  status: "anonymous",
  refresh: async () => {},
  signIn: async () => {
    throw new Error("AuthProvider is missing.");
  },
  signUp: async () => {
    throw new Error("AuthProvider is missing.");
  },
  signOut: async () => {},
};

const AuthContext = createContext<AuthContextValue | null>(null);

/** Safe outside a provider (for example, isolated component tests). */
export function useAuth(): AuthContextValue {
  return useContext(AuthContext) ?? anonymousAuth;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");

  const refresh = useCallback(async () => {
    try {
      const response = await getMe();
      setUser(response.user);
      setStatus("authenticated");
    } catch {
      setUser(null);
      setStatus("anonymous");
    }
  }, []);

  useEffect(() => {
    // Runs once on mount: resolve the session cookie into context state.
    // The setState calls happen in promise callbacks, not during render.
    let cancelled = false;

    void getMe()
      .then((response) => {
        if (cancelled) {
          return;
        }
        setUser(response.user);
        setStatus("authenticated");
      })
      .catch(() => {
        if (cancelled) {
          return;
        }
        setUser(null);
        setStatus("anonymous");
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const response = await loginAccount(email, password);
    setUser(response.user);
    setStatus("authenticated");
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const response = await registerAccount(email, password);
    setUser(response.user);
    setStatus("authenticated");
  }, []);

  const signOut = useCallback(async () => {
    try {
      await logoutAccount();
    } finally {
      setUser(null);
      setStatus("anonymous");
    }
  }, []);

  const value = useMemo(
    () => ({ user, status, refresh, signIn, signUp, signOut }),
    [user, status, refresh, signIn, signUp, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
