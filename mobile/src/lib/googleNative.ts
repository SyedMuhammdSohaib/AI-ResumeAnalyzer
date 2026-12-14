// Native "Continue with Google" for Android app builds (APK and development builds):
// Google's own account sheet (Credential Manager) instead of a browser page.
// Expo Go and web do not include this native code, so they keep the browser login in
// googleAuth.ts.
//
// Setup (once):
// - Google Cloud > Credentials: an "Android" OAuth client with package
//   com.syedsohaib.resumeanalyzer and the SHA-1 of the build's signing key
//   (`eas credentials -p android`). A missing or wrong SHA-1 usually shows up as the sheet
//   closing on its own, with no error.
// - EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID: the "Web application" client ID that Supabase's
//   Google provider already uses (Google puts it in the ID token, and Supabase checks it).
// - Supabase > Authentication > Providers > Google > Client IDs: the web client ID first,
//   then the Android one. Leave "Skip nonce check" off: this file sends a nonce.
import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Crypto from "expo-crypto";
import { Platform } from "react-native";

import { authErrorMessage, supabase } from "./supabase";

type GoogleSignInModule = typeof import("react-native-nitro-google-signin");

function webClientId(): string | null {
  return process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID?.trim() || null;
}

/**
 * True in an Android app build that has a web client ID. Expo Go ("storeClient") does not
 * include the native module, so it uses the browser login.
 */
export function canUseNativeGoogle(): boolean {
  return (
    Platform.OS === "android" &&
    Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
    webClientId() !== null
  );
}

/** Loaded only when needed: requiring it where the native module is missing throws. */
function googleSignIn(): GoogleSignInModule {
  return require("react-native-nitro-google-signin") as GoogleSignInModule;
}

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * A fresh nonce for each login. Google puts the SHA-256 hash in the ID token; Supabase gets
 * the raw value, hashes it and compares, so a stolen ID token cannot be replayed.
 */
async function newNonce(): Promise<{ raw: string; hashed: string }> {
  const raw = toHex(Crypto.getRandomBytes(32));
  const hashed = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, raw);
  return { raw, hashed };
}

function nativeErrorMessage(google: GoogleSignInModule, error: unknown): string | null {
  if (google.isErrorWithCode(error)) {
    switch (error.code) {
      case google.statusCodes.SIGN_IN_CANCELLED:
      case google.statusCodes.IN_PROGRESS:
        return null; // closed by the user, or a second tap while the sheet is open
      case google.statusCodes.PLAY_SERVICES_NOT_AVAILABLE:
        return "Google Play services are missing or out of date on this phone. Update them, or log in with email.";
      case google.statusCodes.DEVELOPER_ERROR:
        return (
          "Google login is not set up for this app build. Check the Android OAuth client " +
          "(package name and SHA-1) in Google Cloud."
        );
    }
  }
  return error instanceof Error ? error.message : "Google login failed. Please try again.";
}

/**
 * Logs in with the native Google sheet. Returns an error message, or null when it worked or
 * the user closed the sheet. A successful login updates the Supabase session.
 */
export async function signInWithGoogleNative(): Promise<string | null> {
  const clientId = webClientId();
  if (!supabase) return "Accounts are not set up.";
  if (!clientId) return "Google login is not set up.";

  const google = googleSignIn();
  const { GoogleOneTapSignIn } = google;
  try {
    const nonce = await newNonce();
    GoogleOneTapSignIn.configure({ webClientId: clientId, nonce: nonce.hashed });
    await GoogleOneTapSignIn.checkPlayServices();

    // The account sheet with every Google account on the phone. With no account on the
    // phone, Google's own dialog lets the user add one.
    let response = await GoogleOneTapSignIn.createAccount();
    if (google.isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.presentExplicitSignIn();
    }
    if (!google.isSuccessResponse(response)) return null; // closed by the user

    const { error } = await supabase.auth.signInWithIdToken({
      provider: "google",
      token: response.data.idToken,
      nonce: nonce.raw,
    });
    return error ? authErrorMessage(error) : null;
  } catch (error) {
    return nativeErrorMessage(google, error);
  }
}

/**
 * Forgets the Google account chosen in the app, so the next login shows the account sheet
 * again. Never throws: logging out of the app must work even if this fails.
 */
export async function signOutOfGoogle(): Promise<void> {
  const clientId = webClientId();
  if (!canUseNativeGoogle() || !clientId) return;
  try {
    const { GoogleOneTapSignIn } = googleSignIn();
    GoogleOneTapSignIn.configure({ webClientId: clientId });
    await GoogleOneTapSignIn.signOut();
  } catch (error) {
    console.warn("Could not sign out of Google:", error);
  }
}
