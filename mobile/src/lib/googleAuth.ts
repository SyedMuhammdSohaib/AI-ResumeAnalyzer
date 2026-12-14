// "Continue with Google" through Supabase.
// Android app builds use Google's native account sheet (googleNative.ts). Expo Go, web, and
// builds without EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID use the browser login below.
//
// Browser login: Supabase sends the user to Google and then back to `redirectTo`, which must
// be listed in Supabase > Authentication > URL Configuration > Redirect URLs:
//   Expo Go:    exp://**              (the address contains the PC's IP and changes)
//   App builds: resumeanalyzer://**   (the scheme in app.json)
//   Web:        http://localhost:8081/** (Expo web, development)
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";

import { canUseNativeGoogle, signInWithGoogleNative } from "./googleNative";
import { authErrorMessage, supabase } from "./supabase";

// Web: closes the Google popup once it lands back on this app.
WebBrowser.maybeCompleteAuthSession();

/** The address Google sends the user back to (see src/app/auth/callback.tsx). */
export function googleRedirectUrl(): string {
  return Linking.createURL("auth/callback");
}

/** Reads key=value pairs from both the ?query and the #fragment of a URL. */
function urlParams(url: string): Record<string, string> {
  const params: Record<string, string> = {};
  const parts = [url.split("#")[1], url.split("#")[0].split("?")[1]];
  for (const part of parts) {
    if (!part) continue;
    for (const pair of part.split("&")) {
      const [key, value = ""] = pair.split("=");
      if (key) params[decodeURIComponent(key)] = decodeURIComponent(value.replace(/\+/g, " "));
    }
  }
  return params;
}

/**
 * Logs in with Google. Returns an error message, or null when it worked or the user
 * closed the Google page. A successful login updates the session, and the root layout
 * then shows the app.
 */
export async function signInWithGoogle(): Promise<string | null> {
  if (canUseNativeGoogle()) return signInWithGoogleNative();
  return signInWithGoogleBrowser();
}

async function signInWithGoogleBrowser(): Promise<string | null> {
  if (!supabase) return "Accounts are not set up.";
  const redirectTo = googleRedirectUrl();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) return authErrorMessage(error);
  if (!data?.url) return "Could not start Google login.";

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== "success") return null; // closed or cancelled by the user

  const params = urlParams(result.url);
  if (params.error_description || params.error) {
    return params.error_description || params.error;
  }
  if (params.code) {
    const { error: codeError } = await supabase.auth.exchangeCodeForSession(params.code);
    return codeError ? authErrorMessage(codeError) : null;
  }
  if (params.access_token && params.refresh_token) {
    const { error: sessionError } = await supabase.auth.setSession({
      access_token: params.access_token,
      refresh_token: params.refresh_token,
    });
    return sessionError ? authErrorMessage(sessionError) : null;
  }
  return (
    "Google did not send a login back. Check that this address is in Supabase's " +
    `Redirect URLs: ${redirectTo}`
  );
}
