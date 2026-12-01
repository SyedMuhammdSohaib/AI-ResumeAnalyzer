import { createClient, type SupabaseClient } from "@supabase/supabase-js";

// Accounts are optional: without these variables the app works as before and the
// login/signup pages say that accounts are not set up.
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const supabase: SupabaseClient | null =
  url && anonKey ? createClient(url, anonKey, { auth: { flowType: "pkce" } }) : null;

/** Absolute URL on this site, for links in emails and OAuth redirects. */
export function siteUrl(path: string): string {
  return `${window.location.origin}${path}`;
}

/** Turn Supabase auth errors into messages a user can act on. */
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
  return error.message;
}
