import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { AuthError, type User, type Session } from "@supabase/supabase-js";
import { supabase, authConfigurationError } from "../services/supabaseClient";
import { setStorageUser, hydrateInitialProjects, flushUserStorage, refreshStorageToken, SyncError } from "../services/userStorage";
import { friendlyOperationError } from "../../lib/user-friendly-errors";

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  authError: string | null;
  /** Signed in, but the account data could not be loaded. Protected screens must stay closed. */
  syncError: string | null;
  retrySync: () => void;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (
    email: string,
    password: string,
  ) => Promise<{ error: AuthError | null; user?: User | null }>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

let currentSessionToken: string | null = null;

export function getSessionAccessToken(): string | null {
  return currentSessionToken;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(authConfigurationError);
  const [syncError, setSyncError] = useState<string | null>(null);
  const retryRef = useRef<() => void>(() => {});

  useEffect(() => {
    let isMounted = true;

    const client = supabase;
    currentSessionToken = null;
    setStorageUser(null);
    if (!client) {
      setLoading(false);
      return () => {
        isMounted = false;
      };
    }
    let revision = 0;
    let loadedUserId: string | null = null;
    const applySession = async (next: Session | null, version: number) => {
      if (!isMounted || version !== revision) return;
      // Supabase repeats SIGNED_IN on tab focus and emits TOKEN_REFRESHED. Reloading the
      // same account would unmount open screens and discard their unsaved state.
      if (next && next.user.id === loadedUserId) {
        currentSessionToken = next.access_token;
        refreshStorageToken(loadedUserId, next.access_token);
        setSession(next);
        return;
      }
      loadedUserId = null;
      setLoading(true);
      currentSessionToken = null;
      setStorageUser(null);
      setSession(null);
      setUser(null);
      setSyncError(null);
      retryRef.current = () => void applySession(next, ++revision);
      let validated: User | null = null;
      try {
        if (next) {
          // getSession reads browser storage; getUser verifies the token with Supabase.
          const { data, error } = await client.auth.getUser(next.access_token);
          if (error) throw error;
          if (!data.user || data.user.id !== next.user.id) throw new AuthError("Sessão inválida.");
          if (!isMounted || version !== revision) return;
          validated = data.user;
          currentSessionToken = next.access_token;
          await hydrateInitialProjects(data.user.id, next.access_token);
          if (!isMounted || version !== revision) return;
          loadedUserId = data.user.id;
          setSession(next);
          setUser(data.user);
        }
        if (isMounted && version === revision) setAuthError(null);
      } catch (cause) {
        if (isMounted && version === revision) {
          if (validated) {
            console.warn("Falha ao carregar os dados da conta:", cause);
            setSyncError(
              cause instanceof SyncError
                ? cause.message
                : friendlyOperationError(cause, "Não foi possível carregar os dados da conta. Tente novamente."),
            );
            setAuthError(null);
            setSession(next);
            setUser(validated);
          } else {
            console.warn("Falha ao validar sessão Supabase:", cause);
            currentSessionToken = null;
            setStorageUser(null);
            setAuthError("Não foi possível validar sua sessão. Entre novamente.");
          }
        }
      } finally {
        if (isMounted && version === revision) setLoading(false);
      }
    };
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, next) => {
      const version = ++revision;
      if (!next) {
        void applySession(null, version);
        return;
      }
      // Defer SDK calls until the auth callback releases its internal lock.
      window.setTimeout(() => {
        void applySession(next, version);
      }, 0);
    });
    const initialVersion = revision;
    client.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (revision === initialVersion) void applySession(data.session, initialVersion);
      })
      .catch((cause) => {
        if (isMounted && revision === initialVersion) {
          console.warn("Falha ao recuperar sessão Supabase:", cause);
          setAuthError("Não foi possível recuperar sua sessão. Entre novamente.");
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
      currentSessionToken = null;
      setStorageUser(null);
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    if (!supabase)
      return { error: new AuthError(authConfigurationError ?? "Autenticação indisponível.") };
    try { await flushUserStorage(); } catch { return { error: new AuthError("Confirme as alterações no Supabase antes de trocar de conta.") }; }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    if (!supabase)
      return { error: new AuthError(authConfigurationError ?? "Autenticação indisponível.") };
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    });
    return { error, user: data.user };
  };

  const signOut = async () => {
    try { await flushUserStorage(); } catch {
      setAuthError("Não foi possível confirmar suas alterações. Tente sincronizar antes de sair.");
      return;
    }
    if (supabase) {
      const { error } = await supabase.auth.signOut();
      if (error) {
        console.warn("Falha ao encerrar sessão Supabase:", error);
        setAuthError("Não foi possível sair. Tente novamente.");
        return;
      }
    }
    currentSessionToken = null;
    setStorageUser(null);
    setSyncError(null);
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        authError,
        syncError,
        retrySync: () => retryRef.current(),
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
