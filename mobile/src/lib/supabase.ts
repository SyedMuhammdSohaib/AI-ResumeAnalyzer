// Mobile version of frontend/lib/supabase.ts.
// Accounts are optional: without these variables the app works as before and the
// login screens say that accounts are not set up.
import "./polyfills";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL?.trim();
const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY?.trim();

/** The website's address, for links in emails (e.g. resetting a password). Optional. */
export const SITE_URL = process.env.EXPO_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "") || null;

export const supabase: SupabaseClient | null =
  url && anonKey
    ? createClient(url, anonKey, {
        auth: {
          // Keeps the login after the app is closed (localStorage on web).
          storage: AsyncStorage,
          autoRefreshToken: true,
          persistSession: true,
          // Google login comes back as ?code=… and googleAuth.ts exchanges it itself.
          detectSessionInUrl: false,
          // PKCE: the code is useless without the verifier this app kept in storage.
          flowType: "pkce",
        },
      })
    : null;

// On Android/iOS, refresh the login token only while the app is open; browsers handle
// this themselves through visibility events.
if (supabase && Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") void supabase.auth.startAutoRefresh();
    else void supabase.auth.stopAutoRefresh();
  });
}

/** Turn Supabase auth errors into messages a user can act on (same as the web app). */
export function authErrorMessage(error: { message: string }): string {
  const message = error.message.toLowerCase();
  if (message.includes("invalid login credentials")) return "Wrong email or password.";
  if (message.includes("email not confirmed")) {
    return "Please confirm your email first. Check your inbox for the link.";
  }
  if (message.includes("already registered")) {
    return "An account with this email already exists. Try logging in instead.";
  }
  if (message.includes("rate limit"))
    return "Too many attempts. Please wait a minute and try again.";
  if (message.includes("network request failed") || message.includes("failed to fetch")) {
    return "Could not reach the login service. Check your internet connection.";
  }
  return error.message;
}
