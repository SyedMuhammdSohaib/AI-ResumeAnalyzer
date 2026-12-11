// Sign up. Not in the design files, so it reuses the Login screen's pieces and styles.
import { router } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  AuthField,
  BackHeader,
  ErrorMessage,
  GoogleButton,
  MIN_PASSWORD_LENGTH,
  OrDivider,
  PrimaryButton,
  TextLink,
  authStyles,
} from "@/components/AuthParts";
import { Text } from "@/components/Typography";
import { signInWithGoogle } from "@/lib/googleAuth";
import { SITE_URL, authErrorMessage, supabase } from "@/lib/supabase";
import { colors, space } from "@/lib/theme";

export default function SignupScreen() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState<"email" | "google" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function signUp() {
    if (!supabase || busy) return;
    if (!name.trim() || !email.trim()) {
      setError("Enter your name and email.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setBusy("email");
    setError(null);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim() },
        // The confirmation link opens the website, which finishes the sign up.
        // Without SITE_URL, Supabase uses the project's Site URL.
        ...(SITE_URL ? { emailRedirectTo: `${SITE_URL}/auth/callback` } : {}),
      },
    });
    setBusy(null);
    if (error) setError(authErrorMessage(error));
    // With a session (email confirmation turned off) the root layout opens Home by itself.
    else if (!data.session) setSentTo(email.trim());
  }

  async function google() {
    if (busy) return;
    setBusy("google");
    setError(null);
    setError(await signInWithGoogle());
    setBusy(null);
  }

  return (
    <SafeAreaView style={styles.safe} edges={["top", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <ScrollView
          style={styles.flex}
          contentContainerStyle={styles.page}
          keyboardShouldPersistTaps="handled"
        >
          <BackHeader title="Create account" />

          {sentTo ? (
            <View style={authStyles.card}>
              <Text style={authStyles.cardTitle}>Check your email</Text>
              <Text style={authStyles.cardText}>
                We sent a confirmation link to <Text style={authStyles.strong}>{sentTo}</Text>. Open
                it to finish creating your account, then log in here.
              </Text>
              <PrimaryButton label="Go to log in" onPress={() => router.replace("/login")} />
            </View>
          ) : (
            <>
              <Text style={authStyles.subtitle}>
                An account keeps your history on every device, in the app and on the website.
              </Text>

              <View>
                <GoogleButton
                  label="Sign up with Google"
                  onPress={google}
                  busy={busy === "google"}
                />
                <OrDivider />
                <View style={styles.form}>
                  <AuthField
                    label="Full name"
                    placeholder="Your name"
                    value={name}
                    onChangeText={setName}
                    maxLength={100}
                    autoComplete="name"
                    textContentType="name"
                    autoCapitalize="words"
                    editable={!busy}
                  />
                  <AuthField
                    label="Email"
                    placeholder="you@example.com"
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    textContentType="emailAddress"
                    editable={!busy}
                  />
                  <AuthField
                    label="Password"
                    hint={`at least ${MIN_PASSWORD_LENGTH} characters`}
                    placeholder="Choose a password"
                    password
                    value={password}
                    onChangeText={setPassword}
                    autoCapitalize="none"
                    autoComplete="new-password"
                    textContentType="newPassword"
                    editable={!busy}
                    onSubmitEditing={signUp}
                    returnKeyType="go"
                  />
                  <ErrorMessage text={error} />
                </View>
              </View>

              <View style={styles.spacer} />

              <PrimaryButton
                label={busy === "email" ? "Creating your account…" : "Create account"}
                onPress={signUp}
                busy={busy === "email"}
                disabled={busy === "google"}
              />
              <View style={authStyles.footer}>
                <Text style={authStyles.footerText}>Already have an account? </Text>
                <TextLink label="Log in" bold onPress={() => router.replace("/login")} />
              </View>
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  page: {
    flexGrow: 1,
    paddingTop: space.screen,
    paddingHorizontal: space.screenLogin,
    paddingBottom: space.screenLogin,
    gap: space.section,
  },
  form: { gap: space.xxl },
  spacer: { flexGrow: 1 },
});
