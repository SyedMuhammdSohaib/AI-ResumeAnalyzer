"use client";

import type { Session, User } from "@supabase/supabase-js";
import { createContext, useContext, useEffect, useState } from "react";

import { setLoginToken } from "@/lib/api";
import { supabase } from "@/lib/supabase";

type AuthState = {
  /** False when Supabase is not configured for this deployment. */
  enabled: boolean;
  /** True until the saved session has been checked. */
  loading: boolean;
  user: User | null;
  /** Token proving the login to our backend (admin API). */
  accessToken: string | null;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const user = session?.user ?? null;
  const accessToken = session?.access_token ?? null;

  useEffect(() => setLoginToken(accessToken), [accessToken]);
  const [loading, setLoading] = useState(supabase !== null);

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
    await supabase?.auth.signOut();
  }

  return (
    <AuthContext.Provider
      value={{
        enabled: supabase !== null,
        loading,
        user,
        accessToken,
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

/** The name the user signed up with, or their Google name, or their email. */
export function displayName(user: User): string {
  const meta = user.user_metadata ?? {};
  return meta.full_name || meta.name || user.email || "Account";
}
