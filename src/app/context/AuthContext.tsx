import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session, AuthError } from '@supabase/supabase-js';
import { supabase } from '../services/supabaseClient';

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error: AuthError | null }>;
  signUp: (email: string, password: string) => Promise<{ error: AuthError | null; user?: User | null }>;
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

  useEffect(() => {
    let isMounted = true;

    // Initial fetch of active session
    supabase.auth
      .getSession()
      .then(({ data: { session: initialSession } }) => {
        if (!isMounted) return;
        setSession(initialSession);
        setUser(initialSession?.user ?? null);
        currentSessionToken = initialSession?.access_token ?? null;
        setLoading(false);
      })
      .catch((err) => {
        console.warn('Failed to fetch initial Supabase session:', err);
        if (isMounted) {
          setSession(null);
          setUser(null);
          currentSessionToken = null;
          setLoading(false);
        }
      });

    // Listen to changes (sign in, sign out, token refresh)
    let unsubscribeFn = () => {};
    try {
      const {
        data: { subscription }
      } = supabase.auth.onAuthStateChange((_event, newSession) => {
        if (!isMounted) return;
        setSession(newSession);
        setUser(newSession?.user ?? null);
        currentSessionToken = newSession?.access_token ?? null;
        setLoading(false);
      });
      if (subscription) {
        unsubscribeFn = () => subscription.unsubscribe();
      }
    } catch (err) {
      console.warn('Failed to subscribe to Supabase auth changes:', err);
    }

    return () => {
      isMounted = false;
      unsubscribeFn();
    };
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    return { error };
  };

  const signUp = async (email: string, password: string) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password
    });
    return { error, user: data.user };
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    currentSessionToken = null;
    setUser(null);
    setSession(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        loading,
        signIn,
        signUp,
        signOut
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextValue => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
