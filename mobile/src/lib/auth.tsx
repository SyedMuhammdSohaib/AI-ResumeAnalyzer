// Mobile version of frontend/components/AuthContext.tsx.
import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";

import { setLoginToken } from "./api";
import { supabase } from "./supabase";

type AuthState = {
  /** False when Supabase is not configured (no keys in mobile/.env). */
  enabled: boolean;
  /** True until the saved session has been checked. */
  loading: boolean;
  user: User | null;
  /** The logged-in user's Supabase token, sent to the backend's admin routes. */
  accessToken: string | null;
  /**
   * Only when accounts are not set up: the user tapped "Continue without an account" on the
   * login screen. Kept in memory, so the app opens on the login screen at every launch.
   */
  guest: boolean;
  continueAsGuest: () => void;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(supabase !== null);
  const [guest, setGuest] = useState(false);
  const user = session?.user ?? null;
  const accessToken = session?.access_token ?? null;

  // Sent with tool requests so the backend applies the logged-in daily limit.
  useEffect(() => setLoginToken(accessToken), [accessToken]);

  useEffect(() => {
    if (!supabase) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setLoading(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setLoading(false);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function signOut() {
    setGuest(false);
    await supabase?.auth.signOut();
  }

  return (
    <AuthContext.Provider
      value={{
        enabled: supabase !== null,
        loading,
        user,
        accessToken,
        guest: supabase === null && guest,
        continueAsGuest: () => setGuest(true),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthState {
  const state = useContext(AuthContext);
  if (!state) throw new Error("useAuth must be used inside <AuthProvider>");
  return state;
}

/** The name the user signed up with, or their email. */
export function displayName(user: User): string {
  const meta = user.user_metadata ?? {};
  return meta.full_name || meta.name || user.email || "Account";
}
