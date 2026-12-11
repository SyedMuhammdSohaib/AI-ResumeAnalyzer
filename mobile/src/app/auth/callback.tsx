// Where Google login sends the user back. The login itself is finished by
// signInWithGoogle (src/lib/googleAuth.ts); this route only exists so the deep link
// does not open a "page not found" screen. It forwards to Home, and the auth guard in
// the root layout sends a logged-out user to the login screen from there.
import { Redirect } from "expo-router";
import * as WebBrowser from "expo-web-browser";

WebBrowser.maybeCompleteAuthSession();

export default function AuthCallback() {
  return <Redirect href="/" />;
}
